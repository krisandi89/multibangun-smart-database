/**
 * ==============================================================================
 * GOOGLE APPS SCRIPT (GAS) - SYSTEM LOGIN MULTIBANGUN SMART DATABASE (v2 - HARDENED)
 * ==============================================================================
 * Perubahan Keamanan v2:
 * - Login HANYA melalui HTTP POST (bukan GET query string agar password tidak bocor di URL/log).
 * - Mendukung password ter-hash SHA-256 dengan salt (`sha256$<salt>$<hash>`).
 * - Kompatibel dengan password lama (plaintext) sambil menyediakan fungsi utilitas
 *   `hashAllPlaintextPasswords()` di Apps Script Editor untuk migrasi sekali klik.
 * - Tidak lagi menyimpan kredensial default plaintext di dalam source code.
 *
 * Cara Deploy / Update:
 * 1. Buka Google Sheets -> Ekstensi -> Apps Script.
 * 2. Ganti seluruh isi Code.gs dengan file ini.
 * 3. (Opsional, disarankan) Jalankan fungsi `hashAllPlaintextPasswords` sekali dari menu Run
 *    agar seluruh password di kolom B berubah menjadi hash SHA-256 yang aman.
 * 4. Klik Deploy -> Manage Deployments -> Edit -> New Version -> Deploy.
 * 5. Simpan URL Web App di Vercel Environment Variable: `GAS_WEBAPP_URL` (BUKAN di frontend).
 * ==============================================================================
 */

const SHEET_USERS = "Users";

/**
 * Endpoint HTTP POST (Satu-satunya metode login yang diizinkan)
 */
function doPost(e) {
  try {
    var params = {};
    if (e && e.postData && e.postData.contents) {
      params = JSON.parse(e.postData.contents);
    }

    var action = (params.action || "").toString().trim();
    if (action === "login") {
      var username = (params.username || "").toString().trim();
      var password = (params.password || "").toString().trim();
      return createJsonResponse(checkLogin(username, password));
    }

    if (action === "ping") {
      return createJsonResponse({ success: true, message: "GAS Auth Service v2 Aktif!" });
    }

    return createJsonResponse({ success: false, message: "Aksi tidak dikenal." });
  } catch (error) {
    return createJsonResponse({ success: false, message: "Error Server: " + error.toString() });
  }
}

/**
 * Endpoint HTTP GET (Hanya untuk health-check ping, login via GET dinonaktifkan demi keamanan)
 */
function doGet(e) {
  var params = (e && e.parameter) ? e.parameter : {};
  if (params.action === "ping") {
    return createJsonResponse({ success: true, message: "GAS Auth Service v2 Aktif!" });
  }
  return createJsonResponse({
    success: false,
    message: "Login via GET dinonaktifkan demi keamanan. Gunakan HTTP POST."
  });
}

/**
 * Verifikasi kredensial pengguna pada Sheet "Users"
 * Kolom: [A: Username, B: Password (hash/plaintext), C: Nama, D: Role (Admin/User), E: Status (Aktif/Nonaktif)]
 */
function checkLogin(username, password) {
  if (!username || !password) {
    return { success: false, message: "Username dan password tidak boleh kosong!" };
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_USERS);

  if (!sheet) {
    return {
      success: false,
      message: "Sheet 'Users' belum dibuat. Jalankan fungsi setupUsersSheet() di Apps Script Editor."
    };
  }

  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) {
    return { success: false, message: "Database pengguna masih kosong." };
  }

  for (var i = 1; i < data.length; i++) {
    var uName = data[i][0].toString().trim();
    var uPassStored = data[i][1].toString().trim();
    var uRealName = data[i][2].toString().trim() || uName;
    var uRole = data[i][3].toString().trim() || "User";
    var uStatus = data[i][4].toString().trim() || "Aktif";

    if (uName.toLowerCase() === username.toLowerCase()) {
      if (uStatus.toLowerCase() !== "aktif") {
        return { success: false, message: "Akun Anda sedang dinonaktifkan." };
      }

      if (verifyPassword(password, uPassStored)) {
        // Auto-upgrade legacy plaintext password to salted SHA-256 on successful login
        if (uPassStored.indexOf("sha256$") !== 0) {
          sheet.getRange(i + 1, 2).setValue(hashPassword(password));
        }

        return {
          success: true,
          message: "Login Berhasil!",
          user: {
            username: uName,
            name: uRealName,
            role: uRole,
            loginTime: new Date().toISOString()
          }
        };
      }

      return { success: false, message: "Username atau password salah." };
    }
  }

  // Pesan generik agar tidak membocorkan apakah username terdaftar (mencegah user enumeration)
  return { success: false, message: "Username atau password salah." };
}

/**
 * Membuat hash SHA-256 dengan random salt: format "sha256$<salt>$<hexHash>"
 */
function hashPassword(plainPassword) {
  var salt = Utilities.getUuid().replace(/-/g, "").slice(0, 16);
  var rawHash = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    salt + ":" + plainPassword,
    Utilities.Charset.UTF_8
  );
  return "sha256$" + salt + "$" + bytesToHex(rawHash);
}

/**
 * Memverifikasi password terhadap format hash "sha256$<salt>$<hex>" atau plaintext lama
 */
function verifyPassword(plainPassword, storedValue) {
  if (!storedValue) return false;

  if (storedValue.indexOf("sha256$") === 0) {
    var parts = storedValue.split("$");
    if (parts.length !== 3) return false;
    var salt = parts[1];
    var expectedHex = parts[2];
    var rawHash = Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256,
      salt + ":" + plainPassword,
      Utilities.Charset.UTF_8
    );
    return constantTimeEquals(bytesToHex(rawHash), expectedHex);
  }

  return constantTimeEquals(plainPassword, storedValue);
}

function bytesToHex(bytes) {
  return bytes
    .map(function (b) {
      var v = (b < 0 ? b + 256 : b).toString(16);
      return v.length === 1 ? "0" + v : v;
    })
    .join("");
}

function constantTimeEquals(a, b) {
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * UTILITAS ADMIN 1: Buat sheet Users kosong dengan header rapi (jalankan manual dari Apps Script Editor)
 */
function setupUsersSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_USERS);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_USERS);
    sheet.appendRow(["Username", "Password", "Nama", "Role", "Status"]);
    sheet.getRange(1, 1, 1, 5).setFontWeight("bold").setBackground("#dc2626").setFontColor("#ffffff");
    Logger.log("Sheet 'Users' berhasil dibuat. Tambahkan baris akun lalu jalankan hashAllPlaintextPasswords().");
  } else {
    Logger.log("Sheet 'Users' sudah ada.");
  }
}

/**
 * UTILITAS ADMIN 2: Hash seluruh password plaintext di kolom B menjadi SHA-256 salted
 */
function hashAllPlaintextPasswords() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_USERS);
  if (!sheet) {
    throw new Error("Sheet 'Users' tidak ditemukan.");
  }

  var data = sheet.getDataRange().getValues();
  var updated = 0;
  for (var i = 1; i < data.length; i++) {
    var pwd = data[i][1].toString().trim();
    if (pwd && pwd.indexOf("sha256$") !== 0) {
      sheet.getRange(i + 1, 2).setValue(hashPassword(pwd));
      updated++;
    }
  }
  Logger.log("Berhasil mengamankan " + updated + " password ke format SHA-256 salted.");
}

function createJsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
