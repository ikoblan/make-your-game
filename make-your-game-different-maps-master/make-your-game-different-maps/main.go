package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"sort"
	"sync"
)

type ScoreEntry struct {
	Name  string `json:"name"`
	Score int    `json:"score"`
	Time  string `json:"time"`
	Date  int64  `json:"date"`
}

var (
	dataFile = "scores.json"
	mu       sync.Mutex
)

func main() {
	fs := http.FileServer(http.Dir("./"))
	http.Handle("/", fs)

	http.HandleFunc("/scores", handleScores)
	http.HandleFunc("/save", handleSave)

	fmt.Println("Сервер запущен на http://localhost:6767")
	log.Fatal(http.ListenAndServe(":6767", nil))
}

func handleScores(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	scores := loadScores()
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(scores)
}

func handleSave(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var newEntry ScoreEntry
	if err := json.NewDecoder(r.Body).Decode(&newEntry); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	mu.Lock()
	scores := loadScores()
	scores = append(scores, newEntry)

	sort.Slice(scores, func(i, j int) bool {
		if scores[i].Score == scores[j].Score {
			return scores[i].Date > scores[j].Date
		}
		return scores[i].Score > scores[j].Score
	})

	saveToFile(scores)
	mu.Unlock()

	w.WriteHeader(http.StatusCreated)
}

func loadScores() []ScoreEntry {
	file, err := os.ReadFile(dataFile)
	if err != nil {
		return []ScoreEntry{}
	}
	var scores []ScoreEntry
	json.Unmarshal(file, &scores)
	return scores
}

func saveToFile(scores []ScoreEntry) {
	data, _ := json.MarshalIndent(scores, "", "  ")
	os.WriteFile(dataFile, data, 0644)
}