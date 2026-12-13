module.exports = async function handler(req, res) {
  const apiKey = process.env.GOOGLE_API_KEY;
  const folderId = req.query.folderId || process.env.DRIVE_FOLDER_ID;

  if (!apiKey || !folderId) {
    return res.status(400).json({
      error: 'Thiếu biến môi trường GOOGLE_API_KEY hoặc DRIVE_FOLDER_ID trên Vercel.'
    });
  }

  try {
    const folderUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}?fields=name&key=${apiKey}`;
    const folderRes = await fetch(folderUrl);
    const folderData = folderRes.ok ? await folderRes.json() : { name: 'Album Hình Ảnh' };

    let allFiles = [];
    let pageToken = '';

    do {
      const q = encodeURIComponent(`'${folderId}' in parents and mimeType contains 'image/' and trashed = false`);
      const fields = encodeURIComponent('nextPageToken, files(id, name, description, createdTime, imageMediaMetadata(width, height, time))');
      let listUrl = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=${fields}&pageSize=100&orderBy=name&key=${apiKey}`;

      if (pageToken) {
        listUrl += `&pageToken=${encodeURIComponent(pageToken)}`;
      }

      const listRes = await fetch(listUrl);
      if (!listRes.ok) {
        const errData = await listRes.json();
        return res.status(listRes.status).json({
          error: errData.error?.message || 'Không thể truy cập thư mục Google Drive.'
        });
      }

      const listData = await listRes.json();
      if (listData.files) {
        allFiles = allFiles.concat(listData.files);
      }
      pageToken = listData.nextPageToken || '';
    } while (pageToken && allFiles.length < 500);

    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    return res.status(200).json({
      albumTitle: folderData.name || 'Album Hình Ảnh',
      total: allFiles.length,
      photos: allFiles
    });
  } catch (err) {
    return res.status(500).json({ error: 'Lỗi hệ thống khi tải dữ liệu album.' });
  }
};