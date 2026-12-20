//go:build js && wasm

// Command kkwasm is the Krazy Kalaha rules engine and computer opponent
// compiled to WebAssembly. It runs in a Web Worker (web/js/engine/worker.js)
// and exports:
//
//	kkBestMove(stateJSON, skill, seed) -> resultJSON   (see mancala.Result)
//	kkLegal(stateJSON)                 -> movesJSON
//	kkVersion()                        -> string
package main

import (
	"encoding/json"
	"syscall/js"

	"github.com/rom/KrazyKalaha/internal/mancala"
)

func errJSON(err error) string {
	b, _ := json.Marshal(map[string]string{"error": err.Error()})
	return string(b)
}

func decode(s string) (*mancala.State, error) {
	var st mancala.State
	if err := json.Unmarshal([]byte(s), &st); err != nil {
		return nil, err
	}
	if err := st.Rules.Validate(); err != nil {
		return nil, err
	}
	if len(st.Board) != 2*st.Rules.Pits+2 {
		return nil, mancala.ErrIllegal
	}
	if st.Rules.Krazy && len(st.Specials) != len(st.Board) {
		st.Specials = make([]int, len(st.Board))
	}
	if st.Rules.MaxPlies <= 0 {
		st.Rules.MaxPlies = 400
	}
	return &st, nil
}

func main() {
	js.Global().Set("kkBestMove", js.FuncOf(func(_ js.Value, a []js.Value) any {
		st, err := decode(a[0].String())
		if err != nil {
			return errJSON(err)
		}
		res := mancala.Best(st, a[1].String(), uint64(a[2].Float()))
		b, _ := json.Marshal(res)
		return string(b)
	}))
	js.Global().Set("kkLegal", js.FuncOf(func(_ js.Value, a []js.Value) any {
		st, err := decode(a[0].String())
		if err != nil {
			return errJSON(err)
		}
		b, _ := json.Marshal(st.Legal())
		return string(b)
	}))
	js.Global().Set("kkVersion", js.FuncOf(func(js.Value, []js.Value) any { return "krazykalaha-engine-1" }))
	js.Global().Call("postMessage", map[string]any{"type": "wasm-ready"})
	select {}
}
