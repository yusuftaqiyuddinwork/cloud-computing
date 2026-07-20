# Folder Management

Aplikasi web sederhana untuk manajemen Amazon S3 (bucket & object) pada emulator cloud lokal (Ministack) untuk Tugas Besar Cloud Computing.

---

## Manual Penggunaan

### 1. Running Emulator

Pastikan Ministack sudah berjalan pada:

```
http://localhost:4566
```

### 2. Install Dependency

```bash
pip install -r requirements.txt
```

### 3. Jalankan Aplikasi

```bash
python app.py
```

### 4. Buka Browser

Buka aplikasi melalui:

```
http://localhost:5000
```

---

## Fitur

- Membuat bucket ("folder")
- Menghapus bucket ("folder")
- Melihat daftar seluruh bucket
- Upload file ke bucket
- Melihat daftar objek dalam bucket
  - Nama
  - Ukuran
  - Waktu ubah
- Mengunduh objek
- Menghapus objek
