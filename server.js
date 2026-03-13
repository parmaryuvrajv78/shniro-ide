const express = require('express');
const path = require('path');
const cors = require('cors');
const multer = require('multer');
const archiver = require('archiver');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));
const upload = multer({ storage: multer.memoryStorage() });

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.post('/api/export', (req, res) => {
  const { files, projectName } = req.body;
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${projectName || 'shniro-project'}.zip"`);
  const archive = archiver('zip', { zlib: { level: 9 } });
  archive.pipe(res);
  for (const [filename, content] of Object.entries(files)) {
    archive.append(content, { name: filename });
  }
  archive.finalize();
});

app.listen(PORT, () => {
  console.log(`Shniro IDE running at http://localhost:${PORT}`);
});
