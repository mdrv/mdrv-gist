# Contoh gist mdrv-gist

Contoh mini mengikuti pola gist pembahasan soal: satu file overview dengan tabel
link, plus file per bagian. `contoh-2.md` sengaja memakai anchor yang salah
(titik tidak diganti strip) supaya badge link check berubah merah — coba jalankan:

```sh
bun run dev example
bun run check example   # exit code 1 karena 1 link broken
```

| Bagian | Isi                                                         |
| ------ | ----------------------------------------------------------- |
| 1      | Kode kecil + pembahasan [📝](#file-contoh-1-md)             |
| 2      | Jebakan anchor: `.md` tidak diganti [📝](#file-contoh-2.md) |
