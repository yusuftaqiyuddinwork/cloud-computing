# Folder Management
Aplikasi web sederhana untuk manajemen Amazon S3 (bucket & object) pada emulator cloud local (ministack) untuk Tugas Besar Clound Computing.
Manual Penggunaan 
## Running Emulator
# 1. Pastikan ministack sudah berjalan di http://localhost:4566
# 2. Install dependency
pip install -r requirements.txt
# 3. Jalankan Aplikasi
Python app.py
# 4. Buka Browser
http://localhost:5000 
## Fitur
1.	Membuat & menghapus bucket (“folder”)
2.	Melihat daftar seluruh bucket
3.	Upload file ke bucket 
4.	Melihat daftar objek dalam bucket (nama, ukuran, waktu ubah)
5.	Mengunduh & menghapus objek
