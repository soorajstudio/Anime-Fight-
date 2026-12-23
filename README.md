# AnimeClash AI — Anime Crossover Battle Arena

## Project Structure

```
AV/
├── package.json
├── README.md
├── src/
│   └── server.js          # Node HTTP server, HTTP Range video streaming, REST API
├── public/
│   ├── index.html         # Main SPA layout (Fight Arena + Next Fight Vote)
│   ├── css/
│   │   └── styles.css     # Dark anime arena UI & YouTube-style player styles
│   └── js/
│       └── app.js         # Player controls, autoplay, likes, comments, voting
├── media/
│   └── videos/            # Drop .mp4 crossover fight videos here
└── data/
    ├── videos.json        # Curated metadata for featured fights
    └── state.json         # Persisted likes, comments, and poll votes
```

## Running

```bash
npm start
```

Open `http://localhost:3000`. Any new `.mp4` added to `media/videos/` is automatically discovered by the server.
