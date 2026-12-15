# The Tsugite Contract

What Ishizue gives [Tsugite](https://github.com/bowo-prasetyo/tsugite) (継手), its sibling, and what Tsugite relies on (design §4.3). Tsugite keeps the same contract from its side in [docs/ISHIZUE_BRIDGE.md](https://github.com/bowo-prasetyo/tsugite/blob/main/docs/ISHIZUE_BRIDGE.md). The two pages describe one contract: when one changes, change the other.

## 1. How it is kept

* **A file, not a shared database.** The three apps share an origin, but Tsugite never reads Ishizue's `ishizue` database. The visitor chooses stones on the *Your stones* page, under **For Tsugite**, and saves a file; in Tsugite they choose *Settings → Import a backup*, then that file.
* **One example file in both repositories:** `tests/fixtures/ishizue-for-tsugite.json`.
  * Here, `tests/tsugite-contract.test.js` checks that `toTsugiteFragments()` writes exactly that file for the same stones, pins its keys, and checks that it stays within the limits Tsugite reads.
  * In Tsugite, `tests/ishizue-bridge.test.js` reads the same file through its importer and checks the scraps it makes.

## 2. The file

Named `ishizue-for-tsugite-YYYY-MM-DD.json`, so it is not mistaken for a backup.

```json
{
  "app": "ishizue",
  "kind": "tsugite-fragments",
  "schemaVersion": 1,
  "exportedAt": 1797206400000,
  "fragments": [
    {
      "kind": "line",
      "text": "The train is crowded and fast, but my breath does not have to rush with it.",
      "locale": "en",
      "createdAt": 1797120000000,
      "source": { "type": "ishizue", "stoneId": "6f1c2a7e-3b4d-4e8f-9a01-2b3c4d5e6f70" }
    }
  ]
}
```

| Field | Ishizue promises |
|---|---|
| `app` | `"ishizue"`, as in a backup |
| `kind` | `"tsugite-fragments"`; a backup has no `kind` and carries `stones` instead |
| `schemaVersion` | `1`, separate from the backup's schema version |
| `exportedAt` | milliseconds since the epoch |
| `fragments` | only the stones the visitor ticked, newest first |
| `fragments[].kind` | `"line"`: one sentence |
| `fragments[].text` | the stone's words, trimmed, 1 to 280 characters |
| `fragments[].locale` | the language the stone was written in: `en`, `ja` or `id` |
| `fragments[].createdAt` | the day the stone was written |
| `fragments[].source` | `{ "type": "ishizue", "stoneId": "<stone id>" }`; stone ids are 36-character UUIDs, and never longer than 92 characters, so Tsugite's id `ishizue-<stoneId>` stays within its 100 |

**Not sent:** whether a stone is pinned, when it was last edited, and anything else about the visitor. Each stone becomes a scrap in Tsugite with a *From Ishizue* tag (Tsugite's `kind: "ishizue"`; its own `line` kind means a verse stanza, which is why it does not use that name).

## 3. Changing it

1. Tsugite learns to read the new shape first (a new `schemaVersion` for a breaking change), and ships.
2. Then Ishizue writes it: change `src/services/exporter.js`, this page and the fixture, and copy the fixture to Tsugite.
