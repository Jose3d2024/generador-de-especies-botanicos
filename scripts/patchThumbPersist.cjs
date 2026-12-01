const fs = require('fs');
const f = 'C:/Users/josei/antigravity/Arborea-Studio-Pro-—-3D-Botanical-Modeler/src/utils/real3DThumbRenderer.ts';
let c = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
function rep(a, b) {
  if (!c.includes(a)) { console.error('NOT FOUND:', a.slice(0, 60)); process.exit(1); }
  c = c.replace(a, b);
}
rep('const MAX_MEMORY_THUMBS = 200;', 'const MAX_MEMORY_THUMBS = 1500;');
rep('let idbHydrationStarted = false;', 'let idbHydrationStarted = false;\nlet idbHydrated = false;');
rep("      if (!db) return;\n      try {\n        const tx = db.transaction(STORE_NAME, 'readonly');",
    "      if (!db) { idbHydrated = true; return; }\n      try {\n        const tx = db.transaction(STORE_NAME, 'readonly');");
rep("                setMemoryThumb(k, v);\n              }\n            }\n          }\n        };",
    "                setMemoryThumb(k, v);\n              }\n            }\n          }\n          idbHydrated = true;\n        };\n        tx.onerror = () => { idbHydrated = true; };\n        tx.onabort = () => { idbHydrated = true; };");
rep("      } catch {\n        // ignore IDB read errors\n      }", "      } catch {\n        idbHydrated = true;\n      }");
rep("    .catch(() => {\n      // ignore IDB open errors\n    });", "    .catch(() => {\n      idbHydrated = true;\n    });");
rep("  const job = partThumbQueue.shift();\n  if (!job) return;",
"  if (!idbHydrated) {\n    loadPersistedThumbs();\n    schedulePartQueueTick(120);\n    return;\n  }\n  const job = partThumbQueue.shift();\n  if (!job) return;\n  const preCached = memoryThumbCache.get(getPartThumbCacheKey(job.kind, job.value, job.colors));\n  if (preCached) {\n    job.onDone(preCached);\n    if (partThumbQueue.length > 0) schedulePartQueueTick(10);\n    return;\n  }");
// persist quickly (don't lose thumbs when the app is closed)
c = c.split('schedulePersistThumbs();').join('schedulePersistThumbs(250);');
rep("    if (isUserInteracting(900)) {\n      schedulePersistThumbs(1200);\n      return;\n    }\n    if (dirtyThumbKeys.size === 0) return;", "    if (dirtyThumbKeys.size === 0) return;");
fs.writeFileSync(f, c);
console.log('ok');
