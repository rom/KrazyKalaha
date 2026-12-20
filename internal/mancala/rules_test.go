package mancala

import (
	"encoding/json"
	"flag"
	"os"
	"reflect"
	"testing"
)

var update = flag.Bool("update", false, "rewrite testdata/vectors.json")

func mustState(t *testing.T, v string) *State {
	t.Helper()
	s, err := NewState(Variants()[v], 7)
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func TestKalahOpening(t *testing.T) {
	s := mustState(t, "kalah")
	// pit 2 has 4 seeds: 3,4,5,store -> extra turn
	ev, err := s.Apply(2)
	if err != nil {
		t.Fatal(err)
	}
	if s.Turn != 0 || s.Board[6] != 1 || ev[len(ev)-1].Kind != "extra" {
		t.Fatalf("want extra turn, got turn=%d board=%v ev=%v", s.Turn, s.Board, ev)
	}
	if _, err := s.Apply(2); err != ErrIllegal {
		t.Fatalf("empty pit must be illegal, got %v", err)
	}
}

func TestKalahCapture(t *testing.T) {
	s := mustState(t, "kalah")
	s.Board = []int{1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 0, 0}
	// pit 0 -> pit 1 (empty, own) captures opposite (index 11)
	if _, err := s.Apply(0); err != nil {
		t.Fatal(err)
	}
	if s.Board[6] != 6 || s.Board[11] != 0 {
		t.Fatalf("capture failed: %v", s.Board)
	}
	if !s.Over || s.Winner != 0 {
		t.Fatalf("game should be over and won: %+v", s)
	}
}

func TestOwareCaptureAndGrandSlam(t *testing.T) {
	s := mustState(t, "oware")
	s.Board = []int{0, 0, 0, 0, 0, 2, 0, 1, 2, 4, 4, 4, 4, 0}
	// player 0 sows pit 5 (2 seeds) into 7 (->2) and 8 (->3): captures both
	if _, err := s.Apply(5); err != nil {
		t.Fatal(err)
	}
	if s.Board[6] != 5 {
		t.Fatalf("oware capture wrong: %v", s.Board)
	}
	g := mustState(t, "oware")
	g.Board = []int{0, 0, 0, 0, 0, 2, 0, 1, 2, 0, 0, 0, 0, 0}
	if _, err := g.Apply(5); err != nil {
		t.Fatal(err)
	}
	if g.Board[6] != 0 {
		t.Fatalf("grand slam must not capture: %v", g.Board)
	}
}

func TestOwareMustFeed(t *testing.T) {
	s := mustState(t, "oware")
	s.Board = []int{3, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0}
	if got := s.Legal(); !reflect.DeepEqual(got, []int{5}) {
		t.Fatalf("must feed: legal=%v", got)
	}
}

func TestAllVariantsTerminate(t *testing.T) {
	for name, r := range Variants() {
		for g := uint64(1); g <= 20; g++ {
			s, _ := NewState(r, uint32(g))
			rr := &rng{s: g}
			for !s.Over {
				l := s.Legal()
				if len(l) == 0 {
					t.Fatalf("%s: no moves but not over: %+v", name, s)
				}
				if _, err := s.Apply(l[rr.next()%uint64(len(l))]); err != nil {
					t.Fatal(err)
				}
			}
			if !r.Krazy && s.Total() != 2*r.Pits*r.Seeds {
				t.Fatalf("%s: seeds not conserved: %d", name, s.Total())
			}
		}
	}
}

func TestAIBeatsRandom(t *testing.T) {
	for _, v := range []string{"kalah", "oware", "avalanche", "krazy"} {
		wins := 0
		for g := uint64(1); g <= 6; g++ {
			s, _ := NewState(Variants()[v], uint32(g))
			rr := &rng{s: g + 99}
			for !s.Over {
				var m int
				if s.Turn == int(g%2) {
					m = Best(s, "normal", g).Move
				} else {
					l := s.Legal()
					m = l[rr.next()%uint64(len(l))]
				}
				if _, err := s.Apply(m); err != nil {
					t.Fatal(err)
				}
			}
			if s.Winner == int(g%2) {
				wins++
			}
		}
		if wins < 5 {
			t.Errorf("%s: AI won only %d/6 against random", v, wins)
		}
	}
}

// vectors are replayed by web/js/engine/rules.test.mjs so both rule engines agree.
type vecStep struct {
	Move   int     `json:"move"`
	Events []Event `json:"events"`
	Board  []int   `json:"board"`
	Turn   int     `json:"turn"`
	Over   bool    `json:"over"`
	Winner int     `json:"winner"`
}
type vecGame struct {
	Variant  string    `json:"variant"`
	Seed     uint32    `json:"seed"`
	Specials []int     `json:"specials,omitempty"`
	Steps    []vecStep `json:"steps"`
}

func TestVectors(t *testing.T) {
	var games []vecGame
	names := []string{"kalah", "kalah_3", "kalah_6", "avalanche", "congkak", "krazy", "oware"}
	for _, name := range names {
		for g := uint32(1); g <= 4; g++ {
			s, _ := NewState(Variants()[name], g)
			vg := vecGame{Variant: name, Seed: g, Specials: s.Specials}
			rr := &rng{s: uint64(g) * 31}
			for !s.Over {
				l := s.Legal()
				m := l[rr.next()%uint64(len(l))]
				ev, err := s.Apply(m)
				if err != nil {
					t.Fatal(err)
				}
				vg.Steps = append(vg.Steps, vecStep{Move: m, Events: ev, Board: append([]int(nil), s.Board...), Turn: s.Turn, Over: s.Over, Winner: s.Winner})
			}
			games = append(games, vg)
		}
	}
	b, _ := json.Marshal(games)
	path := "testdata/vectors.json"
	if *update {
		if err := os.WriteFile(path, b, 0o644); err != nil {
			t.Fatal(err)
		}
		return
	}
	old, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("%v (run go test ./internal/mancala -update)", err)
	}
	if string(old) != string(b) {
		t.Fatal("rules changed: testdata/vectors.json is stale (run go test ./internal/mancala -update and check the JS tests)")
	}
}
