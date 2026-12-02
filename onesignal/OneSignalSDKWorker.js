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

// Versi 4: langsung aktif begitu terpasang (gak nunggu semua tab ditutup).
self.addEventListener('install', function () { self.skipWaiting(); });

self.addEventListener('push', function (event) {
    var tag = '';
    var teks = '';
    try {
        teks = event.data ? event.data.text() : '';
        // Dibaca dari teks mentah supaya gak tergantung struktur payload OneSignal.
        var m = /"skuy_hapus"\s*:\s*"([A-Za-z0-9_-]{1,80})"/.exec(teks);
        if (!m) return;                    // push biasa -> biarkan OneSignal yang urus
        tag = m[1];
    } catch (e) {
        return;                            // gak bisa dibaca -> biarkan OneSignal yang urus
    }

    // Dari sini: ini push "hapus". Cegah OneSignal ikut menampilkannya.
    event.stopImmediatePropagation();

    // Isi tugas yang dihapus (sama dengan isi notif "Tugas baru"-nya), buat cadangan pencocokan.
    var isi = '';
    try { var j = JSON.parse(teks); isi = String(j.alert || j.body || ''); } catch (e) { }

    event.waitUntil((async function () {
        function tunggu(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
        // Notif kosong buatan kita sendiri (judul cuma spasi). Judul asli notif tugas selalu ada isinya.
        function kosong(n) { return typeof n.title === 'string' && n.title.trim() === ''; }
        // Notif tugas yang sama dilihat dari isinya (jaga-jaga kalau tag-nya ternyata beda).
        function samaIsi(n) {
            if (!isi || isi.length < 3 || typeof n.body !== 'string' || n.body.length < 3) return false;
            if (!/tugas/i.test(String(n.title || ''))) return false;
            return n.body.indexOf(isi) === 0 || isi.indexOf(n.body) === 0;
        }
        // Semua notif yang harus lenyap: tag-nya sama, notif kosong, atau isinya sama.
        async function kumpul() {
            var semua = await self.registration.getNotifications();
            var target = semua.filter(function (n) { return n.tag === tag || kosong(n) || samaIsi(n); });
            return { target: target, total: semua.length, tags: semua.map(function (n) { return String(n.tag || ''); }) };
        }

        var catatan = [];
        try {
            // Menimpa notif tugasnya (tag sama) dengan notif kosong tanpa suara...
            await self.registration.showNotification(' ', {
                tag: tag,
                silent: true,
                renotify: false,
                requireInteraction: false
            });
        } catch (e) { catatan.push('show:' + (e && e.name)); }

        // ...lalu tutup. Di Android, close() yang dipanggil terlalu cepat setelah show bisa
        // diabaikan (notifnya belum benar-benar tampil), jadi dikasih jeda dan diulang sampai
        // bersih (maksimal 5 kali, total sekitar 2 detik).
        for (var i = 0; i < 5; i++) {
            await tunggu(i === 0 ? 300 : 500);
            try {
                var k = await kumpul();
                catatan.push(k.target.length + '/' + k.total);
                if (!k.target.length && i > 0) break;    // sudah bersih
                k.target.forEach(function (n) { n.close(); });
            } catch (e) { catatan.push('err:' + (e && e.name)); }
        }

        // Cek terakhir. Kalau masih ada yang nyangkut, tampilkan laporan penyebabnya di layar
        // (menimpa notif yang nyangkut itu), supaya bisa difoto dan dicari akarnya.
        try {
            await tunggu(300);
            var akhir = await kumpul();
            if (akhir.target.length) {
                await self.registration.showNotification('Laporan: gagal menutup', {
                    tag: tag,
                    silent: true,
                    body: 'v4 tag=' + tag.slice(-8) + ' coba=' + catatan.join(',') +
                          ' notif=' + akhir.tags.map(function (t) { return t.slice(-6); }).join('|') +
                          ' isi=' + (isi ? 'ada' : 'kosong')
                });
            }
        } catch (e) { }
    })());
});

importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");
