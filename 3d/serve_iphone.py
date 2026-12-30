"""Serves the game over https on your own network, so an iPhone can play it.

Run: python serve_iphone.py   (stop with Ctrl+C)
The phone must be on the same Wi-Fi as this computer.
"""
import http.server
import shutil
import socket
import ssl
import subprocess
from functools import partial
from pathlib import Path

PORT = 8443
folder = Path(__file__).parent
# The key stays outside the game folder, so it is never served or shared.
certificate_folder = Path.home() / ".drive_certificate"


class GameOnly(http.server.SimpleHTTPRequestHandler):
    """Only hands out the game files, nothing else from the folder."""

    def send_head(self):
        path = Path(self.translate_path(self.path))
        if path.parent.resolve() != folder.resolve() or path.suffix not in (".html", ".js"):
            self.send_error(404)
            return None
        return super().send_head()


def local_address():
    # Connecting a UDP socket sends nothing; it only picks the network card.
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as probe:
        probe.connect(("10.255.255.255", 1))
        return probe.getsockname()[0]


def find_openssl():
    found = shutil.which("openssl")
    if found:
        return found
    # Git for Windows includes it, but does not put it on the PATH.
    git = shutil.which("git")
    if git:
        for parent in Path(git).parents:
            candidate = parent / "usr" / "bin" / "openssl.exe"
            if candidate.exists():
                return str(candidate)
    return None


def make_certificate(address):
    certificate = certificate_folder / f"{address}.crt"
    key = certificate_folder / f"{address}.key"
    if certificate.exists() and key.exists():
        return certificate, key
    openssl = find_openssl()
    if not openssl:
        raise SystemExit("openssl not found (it comes with Git for Windows: Git\\usr\\bin).")
    certificate_folder.mkdir(exist_ok=True)
    subprocess.run(
        [openssl, "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "365",
         "-keyout", str(key), "-out", str(certificate), "-subj", f"/CN={address}",
         "-addext", f"subjectAltName=IP:{address}",
         "-addext", "extendedKeyUsage=serverAuth"],
        check=True, capture_output=True,
    )
    return certificate, key


def main():
    address = local_address()
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(*make_certificate(address))
    server = http.server.ThreadingHTTPServer(("0.0.0.0", PORT), partial(GameOnly, directory=str(folder)))
    server.socket = context.wrap_socket(server.socket, server_side=True)
    print(f"Open on your iPhone: https://{address}:{PORT}/drive.html", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
