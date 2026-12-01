// part3_indexes.js
// Запуск: mongosh "ВАШ_URI" --file part3_indexes.js

db = db.getSiblingDB("spotify");

// коротко виводимо головне з explain()
function showExplain(title, exp) {
  var plan = exp.queryPlanner.winningPlan;
  if (plan.queryPlan) plan = plan.queryPlan; // у нових версіях план лежить тут

  var stages = [];
  var indexName = "-";
  var p = plan;
  while (p) {
    stages.push(p.stage);
    if (p.indexName) indexName = p.indexName;
    p = p.inputStage;
  }

  var st = exp.executionStats;
  print("\n--- " + title + " ---");
  print("stages:              " + stages.join(" <- "));
  print("indexName:           " + indexName);
  print("nReturned:           " + st.nReturned);
  print("totalKeysExamined:   " + st.totalKeysExamined);
  print("totalDocsExamined:   " + st.totalDocsExamined);
  print("executionTimeMillis: " + st.executionTimeMillis);
}

// прибираємо всі індекси крім _id, щоб "до" було чесним
db.tracks.dropIndexes();


// ======================================================
// Завдання 1. Аналіз запиту та індексація
// ======================================================
print("\n=== Завдання 1 ===");

var q1 = {
  track_genre: "pop",
  "audio_features.danceability": { $gte: 0.7 }
};

var before1 = db.tracks.find(q1).sort({ popularity: -1 }).explain("executionStats");
showExplain("Запит 1 БЕЗ індексу", before1);

// ESR: Equality (track_genre) -> Sort (popularity) -> Range (danceability)
db.tracks.createIndex(
  { track_genre: 1, popularity: -1, "audio_features.danceability": 1 },
  { name: "genre_pop_dance" }
);

var after1 = db.tracks.find(q1).sort({ popularity: -1 }).explain("executionStats");
showExplain("Запит 1 З індексом", after1);


// ======================================================
// Завдання 2. Індекс для пошуку музики для роботи
// ======================================================
print("\n=== Завдання 2 ===");

var q2 = {
  explicit: false,
  "audio_features.speechiness": { $lt: 0.1 },
  "audio_features.instrumentalness": { $gt: 0.5 }
};

var before2 = db.tracks.find(q2).explain("executionStats");
showExplain("Запит 2 БЕЗ індексу", before2);

// explicit - точний збіг, тому першим; далі два діапазони
// instrumentalness > 0.5 відсікає більше, тому він раніше за speechiness
db.tracks.createIndex(
  {
    explicit: 1,
    "audio_features.instrumentalness": 1,
    "audio_features.speechiness": 1
  },
  { name: "work_music" }
);

var after2 = db.tracks.find(q2).explain("executionStats");
showExplain("Запит 2 З індексом", after2);

// повний запит з частини 2 (з loudness) теж бере цей індекс
var q2full = {
  explicit: false,
  "audio_features.speechiness": { $lt: 0.1 },
  "audio_features.instrumentalness": { $gt: 0.5 },
  "audio_features.loudness": { $lt: -10 }
};
showExplain("Запит 2 (з loudness) З індексом", db.tracks.find(q2full).explain("executionStats"));


// ======================================================
// Завдання 3. Покривний запит (факультативне)
// ======================================================
print("\n=== Завдання 3 ===");

var q3 = { track_genre: "pop", popularity: { $gte: 70 } };

// як в умові - без проєкції
showExplain("Запит 3 без проєкції", db.tracks.find(q3).explain("executionStats"));

// з проєкцією тільки полів з індексу і без _id
showExplain(
  "Запит 3 з проєкцією {_id:0, track_genre:1, popularity:1}",
  db.tracks.find(q3, { _id: 0, track_genre: 1, popularity: 1 }).explain("executionStats")
);

print("\nІндекси колекції:");
printjson(db.tracks.getIndexes());
