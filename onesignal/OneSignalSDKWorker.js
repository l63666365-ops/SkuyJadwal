// ═══════════════════════════════════════════════════════════════════════════
//  SkuyJadwal - service worker OneSignal
//
//  Tambahan kecil di atas baris importScripts bawaan OneSignal: kalau Worker server
//  mengirim push "tugas ini dihapus" (membawa data skuy_hapus=<tag notif>), notif
//  tugas itu di HP DITUTUP, tanpa menampilkan apa pun ke siswa.
//
//  Aman buat notif lain: push yang gak membawa penanda skuy_hapus sama sekali gak
//  disentuh, langsung diurus OneSignal seperti biasa. Kalau ada yang gagal di sini,
//  OneSignal tetap menampilkan notif biasa ("Tugas dihapus"), jadi paling jelek
//  siswa masih dapat kabar, bukan notif yang hilang.
//
//  Kenapa ada notif kosong sesaat: Chrome mewajibkan SETIAP push menghasilkan notif.
//  Kalau enggak, Chrome menampilkan sendiri "Situs ini diperbarui di latar belakang".
//  Jadi kita tampilkan notif kosong (tanpa suara) dengan tag yang sama, yang sekalian
//  menimpa notif tugasnya, lalu langsung ditutup.
// ═══════════════════════════════════════════════════════════════════════════

// Versi 3: langsung aktif begitu terpasang (gak nunggu semua tab ditutup).
self.addEventListener('install', function () { self.skipWaiting(); });

self.addEventListener('push', function (event) {
    var tag = '';
    try {
        var teks = event.data ? event.data.text() : '';
        // Dibaca dari teks mentah supaya gak tergantung struktur payload OneSignal.
        var m = /"skuy_hapus"\s*:\s*"([A-Za-z0-9_-]{1,80})"/.exec(teks);
        if (!m) return;                    // push biasa -> biarkan OneSignal yang urus
        tag = m[1];
    } catch (e) {
        return;                            // gak bisa dibaca -> biarkan OneSignal yang urus
    }

    // Dari sini: ini push "hapus". Cegah OneSignal ikut menampilkannya.
    event.stopImmediatePropagation();

    event.waitUntil((async function () {
        function tunggu(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
        // Notif kosong buatan kita sendiri (judul cuma spasi). Judul asli notif tugas selalu ada isinya.
        function kosong(n) { return typeof n.title === 'string' && n.title.trim() === ''; }

        try {
            // Menimpa notif tugasnya (tag sama) dengan notif kosong tanpa suara...
            await self.registration.showNotification(' ', {
                tag: tag,
                silent: true,
                renotify: false,
                requireInteraction: false
            });
        } catch (e) { /* tetap lanjut tutup notif yang ada */ }

        // ...lalu tutup. Di Android, close() yang dipanggil terlalu cepat setelah show bisa
        // diabaikan (notifnya belum benar-benar tampil), jadi dikasih jeda dan diulang sampai
        // bersih (maksimal 4 kali, total kurang dari 2 detik).
        for (var i = 0; i < 4; i++) {
            await tunggu(i === 0 ? 300 : 500);
            try {
                var daftar = await self.registration.getNotifications({ tag: tag });
                // Sekalian bersihin sisa notif kosong dari push hapus sebelumnya yang gagal ditutup.
                var semua = await self.registration.getNotifications();
                semua.forEach(function (n) { if (kosong(n) && daftar.indexOf(n) < 0) daftar.push(n); });
                if (!daftar.length && i > 0) break;      // sudah bersih
                daftar.forEach(function (n) { n.close(); });
            } catch (e) { }
        }
    })());
});

importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");
