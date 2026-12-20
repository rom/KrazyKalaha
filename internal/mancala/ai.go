package mancala

import (
	"math"
	"time"
)

// Skill levels, easiest first.
var Skills = []string{"super_easy", "easy", "normal", "hard", "super_hard", "insane"}

// SkillParams describe how a skill level plays.
type SkillParams struct {
	Depth   int           // maximum search depth in plies
	Time    time.Duration // time budget for iterative deepening
	Blunder float64       // probability of a random legal move
	Noise   float64       // random noise added to root move scores
}

// Params returns the parameters of a skill id (unknown ids are "normal").
func Params(skill string) SkillParams {
	switch skill {
	case "super_easy":
		return SkillParams{Depth: 1, Time: 50 * time.Millisecond, Blunder: 0.6, Noise: 6}
	case "easy":
		return SkillParams{Depth: 2, Time: 80 * time.Millisecond, Blunder: 0.25, Noise: 3}
	case "hard":
		return SkillParams{Depth: 8, Time: 400 * time.Millisecond, Blunder: 0.02, Noise: 0.3}
	case "super_hard":
		return SkillParams{Depth: 12, Time: 900 * time.Millisecond}
	case "insane":
		return SkillParams{Depth: 30, Time: 1800 * time.Millisecond}
	default:
		return SkillParams{Depth: 5, Time: 200 * time.Millisecond, Blunder: 0.06, Noise: 1}
	}
}

// Result is the answer of the search.
type Result struct {
	Move   int     `json:"move"`
	Score  float64 `json:"score"`
	Depth  int     `json:"depth"`
	Nodes  int     `json:"nodes"`
	Random bool    `json:"random"`
}

type rng struct{ s uint64 }

func (r *rng) next() uint64 {
	r.s ^= r.s << 13
	r.s ^= r.s >> 7
	r.s ^= r.s << 17
	return r.s
}
func (r *rng) float() float64 { return float64(r.next()>>11) / (1 << 53) }

type searcher struct {
	me       int
	deadline time.Time
	nodes    int
	stopped  bool
	tt       map[uint64]ttEntry
}

type ttEntry struct {
	depth int
	score float64
	flag  int8 // 0 exact, 1 lower, 2 upper
	best  int8
}

// Evaluate scores s from player pl's point of view.
func Evaluate(s *State, pl int) float64 {
	if s.Over {
		d := float64(s.Board[s.Store(pl)] - s.Board[s.Store(1-pl)])
		switch {
		case s.Winner == pl:
			return 1000 + d
		case s.Winner == 1-pl:
			return -1000 + d
		}
		return d
	}
	r := &s.Rules
	mine, theirs := s.Board[s.Store(pl)], s.Board[s.Store(1-pl)]
	v := float64(mine - theirs)
	// seeds kept on one's own side end up in one's store in the Kalah family
	side := float64(s.SideSeeds(pl) - s.SideSeeds(1-pl))
	if r.Stores {
		v += 0.25 * side
	} else {
		v += 0.05 * side
	}
	// moves that end in the store are worth something
	if r.ExtraTurn {
		for i := 0; i < r.Pits; i++ {
			if c := s.Board[s.PitIndex(pl, i)]; c > 0 && c == r.Pits-i {
				v += 0.6
			}
			if c := s.Board[s.PitIndex(1-pl, i)]; c > 0 && c == r.Pits-i {
				v -= 0.6
			}
		}
	}
	// whose turn it is matters a little
	if s.Turn == pl {
		v += 0.3
	} else {
		v -= 0.3
	}
	return v
}

func (s *State) hash() uint64 {
	h := uint64(1469598103934665603)
	for _, v := range s.Board {
		h ^= uint64(v + 1)
		h *= 1099511628211
	}
	h ^= uint64(s.Turn + 7)
	h *= 1099511628211
	return h
}

// Best searches for a move for the player to move. seed drives the random
// parts (blunders and noise) so tests are repeatable.
func Best(s *State, skill string, seed uint64) Result {
	moves := s.Legal()
	if len(moves) == 0 {
		return Result{Move: -1}
	}
	p := Params(skill)
	r := &rng{s: seed*0x9E3779B97F4A7C15 + 1}
	r.next()
	if len(moves) == 1 {
		return Result{Move: moves[0]}
	}
	if p.Blunder > 0 && r.float() < p.Blunder {
		return Result{Move: moves[int(r.next()%uint64(len(moves)))], Random: true}
	}
	se := &searcher{me: s.Turn, deadline: time.Now().Add(p.Time), tt: map[uint64]ttEntry{}}
	best := Result{Move: moves[0], Score: math.Inf(-1)}
	order := append([]int(nil), moves...)
	for depth := 1; depth <= p.Depth; depth++ {
		scores := make(map[int]float64, len(order))
		bestMove, bestScore := -1, math.Inf(-1)
		alpha := math.Inf(-1)
		for _, m := range order {
			c := s.Clone()
			c.ApplyFast(m)
			v := se.search(c, depth-1, alpha, math.Inf(1))
			if se.stopped {
				break
			}
			if p.Noise > 0 {
				v += (r.float()*2 - 1) * p.Noise
			}
			scores[m] = v
			if v > bestScore {
				bestScore, bestMove = v, m
			}
			if v > alpha {
				alpha = v
			}
		}
		if se.stopped && depth > 1 {
			break
		}
		if bestMove >= 0 {
			best = Result{Move: bestMove, Score: bestScore, Depth: depth, Nodes: se.nodes}
		}
		// best move first next iteration
		sortByScore(order, scores)
		if math.Abs(bestScore) >= 900 || se.stopped {
			break
		}
	}
	best.Nodes = se.nodes
	return best
}

func sortByScore(order []int, scores map[int]float64) {
	for i := 1; i < len(order); i++ {
		for j := i; j > 0 && scores[order[j]] > scores[order[j-1]]; j-- {
			order[j], order[j-1] = order[j-1], order[j]
		}
	}
}

// search is a minimax with alpha-beta from se.me's point of view. Extra turns
// keep the same side to move, so it is not a plain negamax.
func (se *searcher) search(s *State, depth int, alpha, beta float64) float64 {
	se.nodes++
	if se.nodes&1023 == 0 && time.Now().After(se.deadline) {
		se.stopped = true
	}
	if se.stopped || depth <= 0 || s.Over {
		return Evaluate(s, se.me)
	}
	key := s.hash()
	a0, b0 := alpha, beta
	bestIdx := int8(-1)
	if e, ok := se.tt[key]; ok {
		if e.depth >= depth {
			switch {
			case e.flag == 0:
				return e.score
			case e.flag == 1 && e.score > alpha:
				alpha = e.score
			case e.flag == 2 && e.score < beta:
				beta = e.score
			}
			if alpha >= beta {
				return e.score
			}
		}
		bestIdx = e.best
	}
	moves := s.Legal()
	if bestIdx >= 0 {
		for i, m := range moves {
			if m == int(bestIdx) {
				moves[0], moves[i] = moves[i], moves[0]
				break
			}
		}
	}
	maxing := s.Turn == se.me
	var best float64
	if maxing {
		best = math.Inf(-1)
	} else {
		best = math.Inf(1)
	}
	bm := -1
	for _, m := range moves {
		c := s.Clone()
		c.ApplyFast(m)
		v := se.search(c, depth-1, alpha, beta)
		if maxing {
			if v > best {
				best, bm = v, m
			}
			if v > alpha {
				alpha = v
			}
		} else {
			if v < best {
				best, bm = v, m
			}
			if v < beta {
				beta = v
			}
		}
		if alpha >= beta {
			break
		}
	}
	if !se.stopped {
		flag := int8(0)
		if best <= a0 {
			flag = 2
		} else if best >= b0 {
			flag = 1
		}
		if len(se.tt) < 1<<20 {
			se.tt[key] = ttEntry{depth: depth, score: best, flag: flag, best: int8(bm)}
		}
	}
	return best
}
