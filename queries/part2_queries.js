// queries/part2_queries.js
// Запуск: mongosh "ВАШ_URI" --file queries/part2_queries.js

db = db.getSiblingDB("spotify");


// ======================================================
// Завдання 1. Треки для вечірки
// ======================================================
print("\n=== Завдання 1. Треки для вечірки ===");

var partyFilter = {
  "audio_features.danceability": { $gt: 0.7 },
  "audio_features.energy": { $gt: 0.7 },
  duration_ms: { $gte: 180000, $lte: 300000 }
};

var partyCount = db.tracks.countDocuments(partyFilter);
print("Знайдено треків: " + partyCount);

var party = db.tracks.find(partyFilter, {
  _id: 0,
  track_name: 1,
  artists: 1,
  track_genre: 1,
  popularity: 1,
  duration_sec: 1,
  "audio_features.danceability": 1,
  "audio_features.energy": 1
}).sort({ popularity: -1 }).limit(10).toArray();

printjson(party);


// ======================================================
// Завдання 2. Виконавці, у яких усі треки популярні
// ======================================================
print("\n=== Завдання 2. Виконавці з популярними треками ===");

var popularArtists = db.tracks.aggregate([
  // один трек може бути в кількох жанрах (дублі з однаковим track_id)
  // тому спочатку лишаємо по одному запису на трек
  {
    $group: {
      _id: "$track_id",
      artists: { $first: "$artists" },
      popularity: { $first: "$popularity" }
    }
  },
  { $unwind: "$artists" },
  {
    $group: {
      _id: "$artists",
      tracks_count: { $sum: 1 },
      min_popularity: { $min: "$popularity" },
      avg_popularity: { $avg: "$popularity" }
    }
  },
  {
    $match: {
      tracks_count: { $gte: 3 },
      min_popularity: { $gte: 60 }
    }
  },
  {
    $project: {
      _id: 0,
      artist: "$_id",
      tracks_count: 1,
      min_popularity: 1,
      avg_popularity: { $round: ["$avg_popularity", 1] }
    }
  },
  { $sort: { avg_popularity: -1, tracks_count: -1, artist: 1 } },
  { $limit: 20 }
]).toArray();

printjson(popularArtists);


// ======================================================
// Завдання 3. Нетипові треки (tempo > mean + 2 * std)
// ======================================================
print("\n=== Завдання 3. Нетипові треки ===");

var outliers = db.tracks.aggregate([
  // рахуємо середнє і std по жанру, а треки складаємо в масив
  {
    $group: {
      _id: "$track_genre",
      avg_tempo: { $avg: "$audio_features.tempo" },
      std_tempo: { $stdDevPop: "$audio_features.tempo" },
      tracks: {
        $push: {
          _id: "$_id",
          track_name: "$track_name",
          popularity: "$popularity",
          artists: "$artists",
          audio_features: { tempo: "$audio_features.tempo" }
        }
      }
    }
  },
  {
    $addFields: {
      outlier_threshold: { $add: ["$avg_tempo", { $multiply: [2, "$std_tempo"] }] }
    }
  },
  // лишаємо тільки треки вище порогу
  {
    $project: {
      _id: 0,
      genre: "$_id",
      avg_tempo: { $round: ["$avg_tempo", 1] },
      outlier_threshold: { $round: ["$outlier_threshold", 1] },
      outlier_tracks: {
        $filter: {
          input: "$tracks",
          as: "t",
          cond: { $gt: ["$$t.audio_features.tempo", "$outlier_threshold"] }
        }
      }
    }
  },
  { $match: { "outlier_tracks.0": { $exists: true } } },
  { $sort: { genre: 1 } }
]).toArray();

print("Жанрів з нетиповими треками: " + outliers.length);
var total = 0;
outliers.forEach(function (g) {
  total += g.outlier_tracks.length;
});
print("Всього нетипових треків: " + total);

// весь результат великий, тому друкую перші 2 жанри
printjson(outliers.slice(0, 2));


// ======================================================
// Завдання 4. Треки для фонової роботи
// ======================================================
print("\n=== Завдання 4. Треки для фонової роботи ===");

var workFilter = {
  "audio_features.loudness": { $lt: -10 },
  "audio_features.speechiness": { $lt: 0.1 },
  "audio_features.instrumentalness": { $gt: 0.5 },
  explicit: false
};

var workCount = db.tracks.countDocuments(workFilter);
print("Знайдено треків: " + workCount);

var work = db.tracks.find(workFilter, {
  _id: 0,
  track_name: 1,
  artists: 1,
  track_genre: 1,
  popularity: 1,
  explicit: 1,
  "audio_features.loudness": 1,
  "audio_features.speechiness": 1,
  "audio_features.instrumentalness": 1
}).sort({ popularity: -1 }).limit(10).toArray();

printjson(work);
