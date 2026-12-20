// Package mancala implements the rules of the mancala variants played in
// Krazy Kalaha and a search-based computer opponent.
//
// The same rules exist in JavaScript (web/js/engine/rules.js), which the
// browser uses to animate moves. This package is compiled to WebAssembly
// (cmd/kkwasm) and runs the computer players in a Web Worker. Shared golden
// test vectors (testdata/vectors.json) keep both implementations identical.
//
// Board layout for p pits per side (n = 2p+2 cells):
//
//	index 0..p-1      player 0's pits, left to right from player 0's view
//	index p           player 0's store
//	index p+1..2p     player 1's pits
//	index 2p+1        player 1's store
//
// Sowing runs counter-clockwise: 0, 1, …, p, p+1, …, 2p+1, 0, …
package mancala

import (
	"errors"
	"fmt"
)

// Sowing styles.
const (
	SowSingle = "single" // one lap; the move ends where the last seed falls
	SowRelay  = "relay"  // last seed in an occupied pit: pick it all up and continue
)

// Capture styles.
const (
	CaptureOpposite = "opposite" // last seed in an empty own pit captures the opposite pit
	CaptureOware    = "oware"    // last seed makes 2 or 3 in an opponent pit: capture backwards
	CaptureNone     = "none"
)

// Krazy pit effects (Rules.Krazy).
const (
	SpecialNone   = 0
	SpecialStar   = 1 // last seed here: extra turn
	SpecialBomb   = 2 // last seed here: the whole pit goes to the mover's store
	SpecialSwirl  = 3 // last seed here: pick the pit up and sow on (once per move)
	SpecialDouble = 4 // last seed here: one bonus seed from the bank to the mover's store per seed in the pit (max 5)
)

// Rules is one complete rule set.
type Rules struct {
	Variant string `json:"variant"`
	Pits    int    `json:"pits"`  // pits per side, 3..9
	Seeds   int    `json:"seeds"` // seeds per pit at the start, 1..10
	// Stores: seeds are sown into the mover's own store (Kalah family).
	Stores bool `json:"stores"`
	// ExtraTurn: the last seed in the mover's store gives another move.
	ExtraTurn bool   `json:"extraTurn"`
	Sowing    string `json:"sowing"`
	Capture   string `json:"capture"`
	// EmptyCapture: CaptureOpposite also fires when the opposite pit is
	// empty (the single seed is still moved to the store).
	EmptyCapture bool `json:"emptyCapture"`
	// SkipOrigin: a lap of 12+ seeds skips the pit it started from (Oware).
	SkipOrigin bool `json:"skipOrigin"`
	// MustFeed: when the opponent has no seeds, a move must give them some (Oware).
	MustFeed bool `json:"mustFeed"`
	// GrandSlam: a move that would capture all of the opponent's seeds captures nothing (Oware Abapa).
	GrandSlam bool `json:"grandSlam"`
	// Krazy: some pits carry special effects (see Special*).
	Krazy bool `json:"krazy"`
	// MaxPlies ends a game that runs too long; each side keeps its own seeds.
	MaxPlies int `json:"maxPlies"`
}

// Variants returns the named rule sets.
func Variants() map[string]Rules {
	kalah := Rules{Variant: "kalah", Pits: 6, Seeds: 4, Stores: true, ExtraTurn: true, Sowing: SowSingle, Capture: CaptureOpposite, MaxPlies: 400}
	k3 := kalah
	k3.Variant, k3.Seeds = "kalah_3", 3
	k6 := kalah
	k6.Variant, k6.Seeds = "kalah_6", 6
	av := kalah
	av.Variant, av.Sowing, av.Capture = "avalanche", SowRelay, CaptureNone
	cg := kalah
	cg.Variant, cg.Pits, cg.Seeds, cg.Sowing = "congkak", 7, 7, SowRelay
	kr := kalah
	kr.Variant, kr.Krazy = "krazy", true
	ow := Rules{Variant: "oware", Pits: 6, Seeds: 4, Stores: false, Sowing: SowSingle, Capture: CaptureOware,
		SkipOrigin: true, MustFeed: true, GrandSlam: true, MaxPlies: 300}
	return map[string]Rules{"kalah": kalah, "kalah_3": k3, "kalah_6": k6, "avalanche": av, "congkak": cg, "krazy": kr, "oware": ow}
}

// Validate checks that r is playable.
func (r Rules) Validate() error {
	switch {
	case r.Pits < 3 || r.Pits > 9:
		return fmt.Errorf("pits %d out of range 3..9", r.Pits)
	case r.Seeds < 1 || r.Seeds > 10:
		return fmt.Errorf("seeds %d out of range 1..10", r.Seeds)
	case r.Sowing != SowSingle && r.Sowing != SowRelay:
		return fmt.Errorf("unknown sowing %q", r.Sowing)
	case r.Capture != CaptureOpposite && r.Capture != CaptureOware && r.Capture != CaptureNone:
		return fmt.Errorf("unknown capture %q", r.Capture)
	}
	return nil
}

// State is a position.
type State struct {
	Rules    Rules `json:"rules"`
	Board    []int `json:"board"`
	Turn     int   `json:"turn"`
	Specials []int `json:"specials,omitempty"` // per cell, Special*
	Plies    int   `json:"plies"`
	Over     bool  `json:"over"`
	Winner   int   `json:"winner"` // -1 draw / undecided
}

// ErrIllegal is returned for illegal moves.
var ErrIllegal = errors.New("illegal move")

// NewState sets up a game. The seed places the krazy pits.
func NewState(r Rules, seed uint32) (*State, error) {
	if r.MaxPlies <= 0 {
		r.MaxPlies = 400
	}
	if err := r.Validate(); err != nil {
		return nil, err
	}
	p := r.Pits
	s := &State{Rules: r, Board: make([]int, 2*p+2), Winner: -1}
	for i := 0; i < p; i++ {
		s.Board[i] = r.Seeds
		s.Board[p+1+i] = r.Seeds
	}
	if r.Krazy {
		s.Specials = KrazyLayout(p, seed)
	}
	return s, nil
}

// KrazyLayout places one of each special per side, mirrored so both
// players get the same chances: side 1's pit i mirrors side 0's pit i.
func KrazyLayout(p int, seed uint32) []int {
	sp := make([]int, 2*p+2)
	rng := seed*2654435761 + 12345
	next := func(n int) int {
		rng ^= rng << 13
		rng ^= rng >> 17
		rng ^= rng << 5
		return int(rng % uint32(n))
	}
	kinds := []int{SpecialStar, SpecialBomb, SpecialSwirl, SpecialDouble}
	used := map[int]bool{}
	for k := 0; k < len(kinds) && k < p; k++ {
		i := next(p)
		for used[i] {
			i = (i + 1) % p
		}
		used[i] = true
		sp[i] = kinds[k]
		sp[p+1+i] = kinds[k]
	}
	return sp
}

// Clone returns a deep copy.
func (s *State) Clone() *State {
	c := *s
	c.Board = append([]int(nil), s.Board...)
	if s.Specials != nil {
		c.Specials = append([]int(nil), s.Specials...)
	}
	return &c
}

// Store returns the store index of player pl.
func (s *State) Store(pl int) int { return s.Rules.Pits + pl*(s.Rules.Pits+1) }

// PitIndex returns the board index of player pl's pit i (0-based from that player's left).
func (s *State) PitIndex(pl, i int) int { return pl*(s.Rules.Pits+1) + i }

// Owner returns the player owning cell idx (pits and store).
func (s *State) Owner(idx int) int {
	if idx <= s.Rules.Pits {
		return 0
	}
	return 1
}

// IsStore reports whether idx is a store.
func (s *State) IsStore(idx int) bool { return idx == s.Rules.Pits || idx == 2*s.Rules.Pits+1 }

// Opposite returns the pit across from idx.
func (s *State) Opposite(idx int) int { return 2*s.Rules.Pits - idx }

// SideSeeds is the number of seeds in player pl's pits.
func (s *State) SideSeeds(pl int) int {
	n := 0
	for i := 0; i < s.Rules.Pits; i++ {
		n += s.Board[s.PitIndex(pl, i)]
	}
	return n
}

// Total is the number of seeds on the board (pits and stores).
func (s *State) Total() int {
	n := 0
	for _, v := range s.Board {
		n += v
	}
	return n
}

// Legal returns the legal moves (pit numbers 0..p-1 of the player to move).
func (s *State) Legal() []int {
	if s.Over {
		return nil
	}
	var moves []int
	for i := 0; i < s.Rules.Pits; i++ {
		if s.Board[s.PitIndex(s.Turn, i)] > 0 {
			moves = append(moves, i)
		}
	}
	if s.Rules.MustFeed && s.SideSeeds(1-s.Turn) == 0 {
		var feed []int
		for _, m := range moves {
			c := s.Clone()
			c.Rules.MustFeed = false
			c.sow(m, nil)
			if c.SideSeeds(1-s.Turn) > 0 {
				feed = append(feed, m)
			}
		}
		return feed
	}
	return moves
}

// Event describes one step of a move for animation and tests.
type Event struct {
	Kind  string `json:"k"`           // pick, sow, relay, capture, extra, special, sweep, grandslam
	Cell  int    `json:"c"`           // board index
	To    int    `json:"to,omitempty"` // destination store for capture/sweep
	Count int    `json:"n,omitempty"`
	Info  int    `json:"i,omitempty"` // special kind
}

// Apply plays move m (pit number of the player to move) and returns the events.
func (s *State) Apply(m int) ([]Event, error) {
	legal := false
	for _, l := range s.Legal() {
		if l == m {
			legal = true
			break
		}
	}
	if !legal {
		return nil, ErrIllegal
	}
	var ev []Event
	extra := s.sow(m, &ev)
	s.Plies++
	s.finish(extra, &ev)
	return ev, nil
}

// ApplyFast plays a move without recording events (used by the search).
// The move must be legal.
func (s *State) ApplyFast(m int) {
	extra := s.sow(m, nil)
	s.Plies++
	s.finish(extra, nil)
}

func emit(ev *[]Event, e Event) {
	if ev != nil {
		*ev = append(*ev, e)
	}
}

// sow performs the sowing and captures of move m and reports whether the
// mover moves again. It does not change Turn.
func (s *State) sow(m int, ev *[]Event) bool {
	r := &s.Rules
	n := len(s.Board)
	me := s.Turn
	myStore := s.Store(me)
	oppStore := s.Store(1 - me)
	origin := s.PitIndex(me, m)
	idx := origin
	hand := s.Board[idx]
	s.Board[idx] = 0
	emit(ev, Event{Kind: "pick", Cell: idx, Count: hand})
	swirled := false
	for laps := 0; ; laps++ {
		start := idx
		for hand > 0 {
			idx = (idx + 1) % n
			if idx == oppStore || (!r.Stores && idx == myStore) {
				continue
			}
			if r.SkipOrigin && idx == start {
				continue
			}
			s.Board[idx]++
			hand--
			emit(ev, Event{Kind: "sow", Cell: idx})
		}
		if s.IsStore(idx) {
			return r.ExtraTurn
		}
		// krazy pits
		if r.Krazy && s.Specials[idx] != SpecialNone {
			switch s.Specials[idx] {
			case SpecialStar:
				emit(ev, Event{Kind: "special", Cell: idx, Info: SpecialStar})
				return true
			case SpecialBomb:
				c := s.Board[idx]
				s.Board[idx] = 0
				s.Board[myStore] += c
				emit(ev, Event{Kind: "special", Cell: idx, Info: SpecialBomb})
				emit(ev, Event{Kind: "capture", Cell: idx, To: myStore, Count: c})
				return false
			case SpecialSwirl:
				if !swirled && s.Board[idx] > 1 {
					swirled = true
					emit(ev, Event{Kind: "special", Cell: idx, Info: SpecialSwirl})
					hand = s.Board[idx]
					s.Board[idx] = 0
					emit(ev, Event{Kind: "relay", Cell: idx, Count: hand})
					continue
				}
			case SpecialDouble:
				b := s.Board[idx]
				if b > 5 {
					b = 5
				}
				s.Board[myStore] += b
				emit(ev, Event{Kind: "special", Cell: idx, Info: SpecialDouble, Count: b})
				// the bonus seeds come from outside the board
			}
		}
		if r.Sowing == SowRelay && s.Board[idx] > 1 && laps < 200 {
			hand = s.Board[idx]
			s.Board[idx] = 0
			emit(ev, Event{Kind: "relay", Cell: idx, Count: hand})
			continue
		}
		break
	}
	switch r.Capture {
	case CaptureOpposite:
		if s.Owner(idx) == me && s.Board[idx] == 1 {
			op := s.Opposite(idx)
			if s.Board[op] > 0 || r.EmptyCapture {
				c := s.Board[op] + 1
				emit(ev, Event{Kind: "capture", Cell: op, To: myStore, Count: s.Board[op]})
				emit(ev, Event{Kind: "capture", Cell: idx, To: myStore, Count: 1})
				s.Board[op] = 0
				s.Board[idx] = 0
				s.Board[myStore] += c
			}
		}
	case CaptureOware:
		if s.Owner(idx) != me {
			var cells []int
			total := 0
			for j := idx; j >= s.PitIndex(1-me, 0) && s.Owner(j) != me; j-- {
				if s.IsStore(j) || (s.Board[j] != 2 && s.Board[j] != 3) {
					break
				}
				cells = append(cells, j)
				total += s.Board[j]
			}
			if len(cells) > 0 {
				if r.GrandSlam && total == s.SideSeeds(1-me) {
					emit(ev, Event{Kind: "grandslam", Cell: idx})
				} else {
					for _, j := range cells {
						emit(ev, Event{Kind: "capture", Cell: j, To: myStore, Count: s.Board[j]})
						s.Board[myStore] += s.Board[j]
						s.Board[j] = 0
					}
				}
			}
		}
	}
	return false
}

// finish handles the turn change and the end of the game.
func (s *State) finish(extra bool, ev *[]Event) {
	r := &s.Rules
	if r.Capture == CaptureOware {
		half := (2 * r.Pits * r.Seeds) / 2
		if s.Board[s.Store(0)] > half || s.Board[s.Store(1)] > half {
			s.end(false, ev)
			return
		}
		s.Turn = 1 - s.Turn
		if len(s.Legal()) == 0 {
			// the player to move cannot move (or cannot feed): the opponent
			// takes what is on their own side
			s.end(true, ev)
			return
		}
		if s.Plies >= r.MaxPlies {
			s.end(true, ev)
		}
		return
	}
	if s.SideSeeds(0) == 0 || s.SideSeeds(1) == 0 || s.Plies >= r.MaxPlies {
		s.end(true, ev)
		return
	}
	if extra {
		emit(ev, Event{Kind: "extra", Cell: s.Store(s.Turn)})
		return
	}
	s.Turn = 1 - s.Turn
}

// end sweeps the remaining seeds (if sweep) to their owners' stores and
// decides the winner.
func (s *State) end(sweep bool, ev *[]Event) {
	if sweep {
		for pl := 0; pl < 2; pl++ {
			st := s.Store(pl)
			for i := 0; i < s.Rules.Pits; i++ {
				j := s.PitIndex(pl, i)
				if s.Board[j] > 0 {
					emit(ev, Event{Kind: "sweep", Cell: j, To: st, Count: s.Board[j]})
					s.Board[st] += s.Board[j]
					s.Board[j] = 0
				}
			}
		}
	}
	s.Over = true
	a, b := s.Board[s.Store(0)], s.Board[s.Store(1)]
	switch {
	case a > b:
		s.Winner = 0
	case b > a:
		s.Winner = 1
	default:
		s.Winner = -1
	}
}
