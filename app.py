import io
import os
import boto3

from botocore.exceptions import ClientError, EndpointConnectionError
from flask import Flask, jsonify, render_template, request, send_file

# Konfigurasi koneksi ke emulator cloud Ministack
AWS_ENDPOINT = os.environ.get("AWS_ENDPOINT_URL", "http://localhost:4566")
AWS_REGION = os.environ.get("AWS_REGION", "us-east-1")
AWS_ACCESS_KEY = os.environ.get("AWS_ACCESS_KEY_ID", "test")
AWS_SECRET_KEY = os.environ.get("AWS_SECRET_ACCESS_KEY", "test")

app = Flask(__name__)

def get_s3_client():
    """Buat client S3 baru yang mengarah ke endpoint emulator."""
    return boto3.client(
        "s3",
        endpoint_url=AWS_ENDPOINT,
        region_name=AWS_REGION,
        aws_access_key_id=AWS_ACCESS_KEY,
        aws_secret_access_key=AWS_SECRET_KEY,
    )

def api_error(message, status=400, code="Error"):
    return jsonify({"ok": False, "code": code, "message": message}), status

@app.errorhandler(ClientError)
def handle_client_error(err):
    """Tangkap semua error dari boto3/S3 secara terpusat."""
    error_info = err.response.get("Error", {})
    return api_error(
        error_info.get("Message", str(err)),
        status=400,
        code=error_info.get("Code", "ClientError"),
    )

@app.errorhandler(EndpointConnectionError)
def handle_connection_error(err):
    """Tangkap kondisi saat emulator (LocalStack/Ministack) belum berjalan."""
    return api_error(
        f"Tidak dapat terhubung ke emulator di {AWS_ENDPOINT}. "
        "Pastikan LocalStack/Ministack sudah berjalan.",
        status=503,
        code="EndpointUnavailable",
    )

# Halaman utama
@app.route("/")
def index():
    return render_template("index.html", endpoint=AWS_ENDPOINT)

# API Bucket ("Folder")
@app.route("/api/buckets", methods=["GET"])
def list_buckets():
    s3 = get_s3_client()
    resp = s3.list_buckets()
    buckets = [
        {"name": b["Name"], "created": b["CreationDate"].isoformat()}
        for b in resp.get("Buckets", [])
    ]
    buckets.sort(key=lambda b: b["name"])
    return jsonify({"ok": True, "data": buckets})

@app.route("/api/buckets", methods=["POST"])
def create_bucket():
    payload = request.get_json(silent=True) or {}
    name = payload.get("name", "").strip().lower()
    if not name:
        return api_error("Nama folder (bucket) wajib diisi.")
    s3 = get_s3_client()
    s3.create_bucket(Bucket=name)
    return jsonify({"ok": True, "message": f"Folder '{name}' berhasil dibuat."})

@app.route("/api/buckets/<bucket_name>", methods=["DELETE"])
def delete_bucket(bucket_name):
    s3 = get_s3_client()
    # S3 gagal menghapus bucket yang masih berisi objek
    objects = s3.list_objects_v2(Bucket=bucket_name).get("Contents", [])
    if objects:
        s3.delete_objects(
            Bucket=bucket_name,
            Delete={"Objects": [{"Key": o["Key"]} for o in objects]},
        )
    s3.delete_bucket(Bucket=bucket_name)
    return jsonify({"ok": True, "message": f"Folder '{bucket_name}' berhasil dihapus."})

# API Objek dalam bucket
@app.route("/api/buckets/<bucket_name>/objects", methods=["GET"])
def list_objects(bucket_name):
    s3 = get_s3_client()
    resp = s3.list_objects_v2(Bucket=bucket_name)
    objects = [
        {
            "key": o["Key"],
            "size": o["Size"],
            "last_modified": o["LastModified"].isoformat(),
        }
        for o in resp.get("Contents", [])
    ]
    objects.sort(key=lambda o: o["key"])
    return jsonify({"ok": True, "data": objects})

@app.route("/api/buckets/<bucket_name>/objects", methods=["POST"])
def upload_object(bucket_name):
    file = request.files.get("file")
    if not file or not file.filename:
        return api_error("Berkas yang akan diunggah tidak ditemukan.")
    s3 = get_s3_client()
    s3.put_object(Bucket=bucket_name, Key=file.filename, Body=file.read())
    return jsonify(
        {"ok": True, "message": f"Berkas '{file.filename}' berhasil diunggah."}
    )

@app.route("/api/buckets/<bucket_name>/objects/<path:object_key>", methods=["GET"])
def download_object(bucket_name, object_key):
    s3 = get_s3_client()
    obj = s3.get_object(Bucket=bucket_name, Key=object_key)
    return send_file(
        io.BytesIO(obj["Body"].read()),
        download_name=object_key.rsplit("/", 1)[-1],
        as_attachment=True,
    )

@app.route(
    "/api/buckets/<bucket_name>/objects/<path:object_key>", methods=["DELETE"]
)
def delete_object(bucket_name, object_key):
    s3 = get_s3_client()
    s3.delete_object(Bucket=bucket_name, Key=object_key)
    return jsonify({"ok": True, "message": f"Objek '{object_key}' berhasil dihapus."})

if __name__ == "__main__":
    app.run(debug=True, port=5000)
