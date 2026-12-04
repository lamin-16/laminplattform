const fs = require('fs');
const path = require('path');

const AUTO_RE = /^laminplattform-\d{4}-\d{2}-\d{2}\.db$/;
const SAFETY_RE = /^before-restore-.*\.db$/;
const pad = (n) => String(n).padStart(2, '0');

function dayStamp(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function fullStamp(d = new Date()) {
  return `${dayStamp(d)}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
}

function listBackups(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.db'))
    .map((f) => {
      const st = fs.statSync(path.join(dir, f));
      return { name: f, size: st.size, mtime: st.mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime);
}

// يحتفظ بآخر 14 نسخة يومية وآخر 5 نسخ أمان (قبل الاسترجاع)
function pruneBackups(dir, keepAuto = 14, keepSafety = 5) {
  const files = fs.readdirSync(dir);
  const drop = (re, keep) =>
    files
      .filter((f) => re.test(f))
      .sort()
      .reverse()
      .slice(keep)
      .forEach((f) => {
        try {
          fs.unlinkSync(path.join(dir, f));
        } catch (_) {
          /* ignore */
        }
      });
  drop(AUTO_RE, keepAuto);
  drop(SAFETY_RE, keepSafety);
}

// هل الملف قاعدة بيانات LaminPlattform صالحة؟
function isValidBackup(file, Database) {
  let d = null;
  try {
    d = new Database(file, { readonly: true, fileMustExist: true });
    const names = d.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((r) => r.name);
    return ['products', 'variants'].every((n) => names.includes(n));
  } catch (_) {
    return false;
  } finally {
    if (d) {
      try {
        d.close();
      } catch (_) {
        /* ignore */
      }
    }
  }
}

function removeSidecars(dbPath) {
  for (const s of ['-wal', '-shm']) {
    try {
      fs.unlinkSync(dbPath + s);
    } catch (_) {
      /* ignore */
    }
  }
}

module.exports = { AUTO_RE, dayStamp, fullStamp, listBackups, pruneBackups, isValidBackup, removeSidecars };
