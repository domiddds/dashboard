import os
from flask import Flask, render_template_string, send_from_directory

app = Flask(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FONTS_DIR = os.path.join(BASE_DIR, "fonts")


@app.route("/api/fonts/<path:filename>")
def serve_fonts(filename):
    return send_from_directory(FONTS_DIR, filename)


HTML_TEMPLATE = """
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Dominic's Dashboard</title>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <style>
        @font-face {
            font-family: 'Contrail One';
            src: url('/api/fonts/ContrailOne-Regular.ttf') format('truetype');
            font-weight: 400;
            font-style: normal;
        }

        @font-face {
            font-family: 'PT Sans Narrow';
            src: url('/api/fonts/PTSansNarrow-Regular.ttf') format('truetype');
            font-weight: 400;
            font-style: normal;
        }

        @font-face {
            font-family: 'PT Sans Narrow';
            src: url('/api/fonts/PTSansNarrow-Bold.ttf') format('truetype');
            font-weight: 700;
            font-style: normal;
        }

        :root {
            --bg-main: #f4f5f0;
            --olive-dark: #848e68;
            --olive-medium: #a9b293;
            --olive-light: #d8ddd0;
            --olive-card-bg: #c6ccb9;
            --olive-sub-bg: #b5bca7;
            --forest-green: #0b6333;
            --forest-green-dark: #074724;
            --text-dark: #1f291c;
            --white: #ffffff;
        }

        * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
        }

        body {
            font-family: 'PT Sans Narrow', sans-serif;
            background-color: var(--bg-main);
            color: var(--text-dark);
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            overflow-x: hidden;
        }

        /* ================= TOP HEADER ================= */
        .top-header {
            display: grid;
            grid-template-columns: 350px 1fr 370px;
            align-items: center;
            padding: 16px 24px;
            background-color: #ffffff;
            gap: 20px;
        }

        /* Left: Profile Box with Local Disk Image Upload */
        .profile-card {
            background-color: var(--olive-dark);
            border-radius: 8px;
            padding: 14px 18px;
            display: flex;
            align-items: center;
            gap: 16px;
            box-shadow: 0 2px 5px rgba(0, 0, 0, 0.12);
        }

        .avatar-upload-box {
            width: 82px;
            height: 82px;
            border-radius: 8px;
            background-color: #55613e;
            border: 2px dashed #d8ddd0;
            overflow: hidden;
            flex-shrink: 0;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            position: relative;
            transition: border-color 0.2s, background-color 0.2s;
            color: #f4f5f0;
            text-align: center;
        }

        .avatar-upload-box:hover {
            border-color: #ffffff;
            background-color: #465032;
        }

        .avatar-upload-box img {
            width: 100%;
            height: 100%;
            object-fit: cover;
            display: none;
        }

        .avatar-placeholder {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 4px;
            padding: 4px;
            font-size: 11px;
            line-height: 1.1;
        }

        .profile-info {
            display: flex;
            flex-direction: column;
            justify-content: center;
        }

        /* Section Title Heading 3: Dominic's Dashboard (20pt Contrail One, NOT centered, NOT all caps) */
        .profile-title {
            font-family: 'Contrail One', cursive;
            font-size: 20pt;
            font-weight: 400;
            color: #1a2417;
            line-height: 1.1;
            text-align: left;
            text-transform: none;
            margin-bottom: 4px;
        }

        /* Project Heading 2 applied to DRAFTER (14pt Contrail One, Capslock) */
        .profile-role {
            font-family: 'Contrail One', cursive;
            font-size: 14pt;
            font-weight: 400;
            color: #2c3824;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }

        /* Center: Real-Time Date & Time (WIB GMT+7) */
        .clock-container {
            text-align: center;
            font-family: 'Contrail One', cursive;
            color: #0e4f28;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
        }

        /* Section Title Heading 2: Real-Time Date TODAY (60pt Contrail One, Centered) */
        .clock-date {
            font-family: 'Contrail One', cursive;
            font-size: 60pt;
            font-weight: 400;
            line-height: 1.05;
            text-align: center;
            text-transform: uppercase;
        }

        /* Section Title Heading 1: Real-Time hh:mm WIB (80pt Contrail One) */
        .clock-time {
            font-family: 'Contrail One', cursive;
            font-size: 80pt;
            font-weight: 400;
            line-height: 1.0;
            text-align: center;
        }

        /* Right: Sedang Berlangsung Widget */
        .ongoing-widget {
            background-color: #ffffff;
            border: 1px solid #c5cbb8;
            border-radius: 6px;
            overflow: hidden;
            box-shadow: 0 2px 5px rgba(0, 0, 0, 0.08);
        }

        /* Section Title Heading 3: PROYEK SEDANG BERLANGSUNG (20pt Contrail One, Centered, Capslock) */
        .ongoing-header {
            background-color: var(--olive-dark);
            color: #ffffff;
            font-family: 'Contrail One', cursive;
            font-size: 20pt;
            font-weight: 400;
            text-align: center;
            text-transform: uppercase;
            padding: 6px 12px;
            letter-spacing: 0.5px;
        }

        .ongoing-list {
            list-style: none;
            padding: 6px 12px;
            font-family: 'PT Sans Narrow', sans-serif;
            font-size: 15pt;
        }

        .ongoing-list li {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 4px 0;
            border-bottom: 1px solid #eef0ea;
            color: #222;
        }

        .ongoing-list li:last-child {
            border-bottom: none;
        }

        .ongoing-time {
            color: #5e665a;
            font-size: 13pt;
        }

        .ongoing-footer {
            display: flex;
            justify-content: flex-end;
            padding: 4px 10px 8px;
        }

        .btn-see-all {
            background-color: var(--olive-dark);
            color: #ffffff;
            font-family: 'PT Sans Narrow', sans-serif;
            font-size: 12pt;
            padding: 2px 12px;
            border-radius: 4px;
            text-decoration: none;
            font-style: italic;
        }

        /* ================= RUNNING TEXT BAR ================= */
        .marquee-bar {
            background-color: var(--olive-medium);
            border-top: 2px solid var(--forest-green);
            border-bottom: 2px solid var(--forest-green);
            padding: 6px 0;
            overflow: hidden;
            white-space: nowrap;
            cursor: pointer;
        }

        /* Uses Project Heading 2 font style (14pt Contrail One), NOT capslock per exception */
        .marquee-text {
            display: inline-block;
            width: 100%;
            text-align: center;
            font-family: 'Contrail One', cursive;
            font-size: 14pt;
            font-weight: 400;
            color: #1f291c;
            animation: marqueeScroll 18s linear infinite;
        }

        .marquee-bar:hover .marquee-text {
            animation-play-state: paused;
        }

        @keyframes marqueeScroll {
            0% { transform: translateX(65%); }
            100% { transform: translateX(-65%); }
        }

        /* ================= MAIN WORKSPACE ================= */
        .workspace {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 24px;
            padding: 20px 24px;
            flex: 1;
        }

        .column-panel {
            background-color: var(--olive-light);
            border: 1px solid #b8c0ab;
            border-radius: 8px;
            padding: 14px;
            box-shadow: 0 3px 8px rgba(0, 0, 0, 0.08);
            display: flex;
            flex-direction: column;
            gap: 14px;
        }

        /* Column Action Headers */
        .left-top-actions {
            display: flex;
            align-items: center;
            gap: 8px;
        }

        /* Section Title Heading 3: + PROYEK BARU (20pt Contrail One, Centered, Capslock) */
        .btn-new-project {
            background-color: var(--forest-green);
            color: #ffffff;
            border: none;
            border-radius: 5px;
            padding: 6px 20px;
            font-family: 'Contrail One', cursive;
            font-size: 20pt;
            font-weight: 400;
            text-transform: uppercase;
            text-align: center;
            cursor: pointer;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            box-shadow: 0 2px 4px rgba(0, 0, 0, 0.15);
            min-width: 220px;
        }

        .btn-new-project:hover {
            background-color: var(--forest-green-dark);
        }

        .btn-edit-icon {
            background-color: var(--forest-green);
            color: #ffffff;
            border: none;
            border-radius: 5px;
            width: 44px;
            height: 44px;
            font-size: 16px;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
        }

        .right-top-banner {
            background-color: var(--forest-green);
            color: #ffffff;
            border-radius: 5px;
            padding: 6px 16px;
            display: flex;
            justify-content: center;
            align-items: center;
            position: relative;
        }

        /* Section Title Heading 3: PROYEK SELESAI (20pt Contrail One, Centered, Capslock) */
        .right-top-banner h2 {
            font-family: 'Contrail One', cursive;
            font-size: 20pt;
            font-weight: 400;
            text-transform: uppercase;
            text-align: center;
            letter-spacing: 0.5px;
            margin: 0 auto;
        }

        .btn-close-banner {
            background: #ffffff;
            color: var(--forest-green);
            border: none;
            width: 22px;
            height: 22px;
            border-radius: 50%;
            font-size: 12px;
            font-weight: bold;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            position: absolute;
            right: 12px;
        }

        /* ================= PROJECT CARDS ================= */
        .project-card {
            background-color: var(--olive-card-bg);
            border-radius: 6px;
            padding: 14px 16px;
            border: 1px solid #aeb6a0;
        }

        .project-card-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-bottom: 12px;
        }

        /* Project Heading 1: Project Names (20pt PT Sans Narrow - Bold) */
        .project-title {
            font-family: 'PT Sans Narrow', sans-serif;
            font-size: 20pt;
            font-weight: 700;
            color: #1a2417;
            line-height: 1.15;
            margin-bottom: 4px;
        }

        /* Project Heading 3: Project Descriptions (15pt PT Sans Narrow - Regular) */
        .project-desc {
            font-family: 'PT Sans Narrow', sans-serif;
            font-size: 15pt;
            font-weight: 400;
            color: #2d3629;
            line-height: 1.3;
            max-width: 94%;
        }

        .card-controls {
            display: flex;
            gap: 6px;
        }

        .icon-btn {
            width: 22px;
            height: 22px;
            border-radius: 50%;
            border: none;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 11px;
            cursor: pointer;
            color: #444;
            background-color: #ffffff;
            box-shadow: 0 1px 2px rgba(0, 0, 0, 0.15);
        }

        .icon-btn.collapse-btn {
            background-color: #6b735b;
            color: #ffffff;
        }

        /* ================= VERTICAL TIMELINE STEPPER ================= */
        .timeline-wrapper {
            position: relative;
            padding-left: 20px;
            margin-top: 8px;
            display: flex;
            flex-direction: column;
            gap: 10px;
        }

        .timeline-wrapper::before {
            content: '';
            position: absolute;
            left: 6px;
            top: 10px;
            bottom: 10px;
            width: 3px;
            background-color: var(--forest-green);
        }

        .timeline-step {
            position: relative;
        }

        .timeline-step::before {
            content: '';
            position: absolute;
            left: -18px;
            top: 8px;
            width: 11px;
            height: 11px;
            border-radius: 50%;
            background-color: var(--forest-green);
            border: 2px solid #d8ddd0;
            z-index: 2;
        }

        .step-row-simple {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 3px 0;
        }

        /* Project Heading 2: Children-section of projects & Status Boxes (14pt Contrail One, Capslock) */
        .step-label {
            font-family: 'Contrail One', cursive;
            font-size: 14pt;
            font-weight: 400;
            color: #1f291c;
            text-transform: uppercase;
            letter-spacing: 0.3px;
        }

        .status-pill {
            background-color: #848e6f;
            color: #ffffff;
            font-family: 'Contrail One', cursive;
            font-size: 14pt;
            font-weight: 400;
            padding: 2px 18px;
            border-radius: 4px;
            min-width: 92px;
            text-align: center;
            text-transform: uppercase;
            letter-spacing: 0.4px;
        }

        .status-pill.empty {
            background-color: #e6e9e0;
            height: 28px;
        }

        /* Sub-task Box */
        .task-box {
            background-color: var(--olive-sub-bg);
            border: 1px solid #9fa791;
            border-radius: 5px;
            padding: 10px 12px;
        }

        .task-box-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 4px;
        }

        .task-box-actions {
            display: flex;
            align-items: center;
            gap: 6px;
        }

        /* Project Heading 3 for sub-task descriptions (15pt PT Sans Narrow - Regular) */
        .task-desc {
            font-family: 'PT Sans Narrow', sans-serif;
            font-size: 15pt;
            font-weight: 400;
            color: #262e22;
            line-height: 1.3;
            margin-bottom: 8px;
        }

        /* Nested Revision Sub-Card */
        .revision-box {
            background-color: #a4ac95;
            border-radius: 4px;
            padding: 8px 10px;
            margin-top: 6px;
            border: 1px solid #929b83;
        }

        .revision-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 4px;
        }

        .revision-title-group {
            display: flex;
            align-items: center;
            gap: 8px;
        }

        .rev-close-icon {
            width: 18px;
            height: 18px;
            border-radius: 50%;
            background: #ffffff;
            color: #333;
            font-size: 10px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            font-weight: bold;
        }

        /* ================= FOOTER ================= */
        .footer {
            background-color: var(--olive-dark);
            color: #f0f3eb;
            text-align: center;
            font-family: 'PT Sans Narrow', sans-serif;
            font-size: 13pt;
            padding: 8px 0;
            margin-top: auto;
        }

        /* ================= RESPONSIVE SCALING ================= */
        @media (max-width: 1350px) {
            .top-header {
                grid-template-columns: 1fr;
                text-align: center;
            }
            .profile-card {
                justify-content: center;
            }
            .clock-date {
                font-size: 42pt;
            }
            .clock-time {
                font-size: 56pt;
            }
            .workspace {
                grid-template-columns: 1fr;
            }
        }
    </style>
</head>
<body>

    <!-- 1) HEADER -->
    <header class="top-header">
        <!-- Left: Profile Box with Manual Local Disk Image Upload -->
        <div class="profile-card">
            <label for="avatar-input" class="avatar-upload-box" title="Klik untuk unggah foto profil dari komputer">
                <img id="avatar-preview" alt="Profile Photo">
                <div class="avatar-placeholder" id="avatar-placeholder">
                    <i class="fa-solid fa-camera" style="font-size: 20px;"></i>
                    <span>Pilih Foto</span>
                </div>
            </label>
            <input type="file" id="avatar-input" accept="image/*" style="display: none;">

            <div class="profile-info">
                <h3 class="profile-title">Dominic's Dashboard</h3>
                <span class="profile-role">DRAFTER</span>
            </div>
        </div>

        <!-- Center: Real-Time Date and Time (WIB GMT+7) -->
        <div class="clock-container">
            <h2 class="clock-date" id="live-date">SENIN, 14 DESEMBER 2026</h2>
            <h1 class="clock-time" id="live-time">11:54 WIB</h1>
        </div>

        <!-- Right: Sedang Berlangsung (Ongoing / Not Dealed Yet) -->
        <div class="ongoing-widget">
            <h3 class="ongoing-header">PROYEK SEDANG BERLANGSUNG</h3>
            <ul class="ongoing-list">
                <li><span>1. Klien1, Lokasi1</span><span class="ongoing-time">5 hari yang lalu</span></li>
                <li><span>2. Klien2, Lokasi2</span><span class="ongoing-time">5 hari yang lalu</span></li>
                <li><span>3. Klien3, Lokasi3</span><span class="ongoing-time">4 hari yang lalu</span></li>
                <li><span>4. Klien4, Lokasi4</span><span class="ongoing-time">3 hari yang lalu</span></li>
            </ul>
            <div class="ongoing-footer">
                <a href="#" class="btn-see-all">Lihat selengkapnya</a>
            </div>
        </div>
    </header>

    <!-- 2) RUNNING TEXT (Real-Time Announcement) -->
    <div class="marquee-bar" onclick="editAnnouncement()" title="Klik untuk mengubah pengumuman">
        <div class="marquee-text" id="marquee-announcement">Running text will appear here!</div>
    </div>

    <!-- 3) PROJECTS WORKSPACE -->
    <main class="workspace">

        <!-- LEFT: + PROYEK BARU -->
        <section class="column-panel">
            <div class="left-top-actions">
                <button class="btn-new-project" onclick="addNewProjectPrompt()">
                    + PROYEK BARU
                </button>
                <button class="btn-edit-icon" title="Edit Daftar Proyek">
                    <i class="fa-regular fa-pen-to-square"></i>
                </button>
            </div>

            <div id="active-projects-container">
                <!-- Sample Active Project Card -->
                <div class="project-card">
                    <div class="project-card-header">
                        <div>
                            <h1 class="project-title">Klien1, Lokasi1</h1>
                            <h3 class="project-desc">
                                Ruang lingkup pengukuran lapangan, penyusunan gambar kerja awal, dan verifikasi spesifikasi teknis bangunan sebelum tahap estimasi biaya.
                            </h3>
                        </div>
                        <div class="card-controls">
                            <button class="icon-btn" title="Edit"><i class="fa-solid fa-pen"></i></button>
                            <button class="icon-btn" onclick="this.closest('.project-card').remove()" title="Hapus"><i class="fa-solid fa-xmark"></i></button>
                            <button class="icon-btn collapse-btn" onclick="toggleCard(this)" title="Tutup/Buka">
                                <i class="fa-solid fa-chevron-up"></i>
                            </button>
                        </div>
                    </div>

                    <div class="timeline-wrapper">
                        <!-- Step 1 -->
                        <div class="timeline-step">
                            <div class="step-row-simple">
                                <h2 class="step-label">LAPORAN SURVEI</h2>
                                <span class="status-pill empty"></span>
                            </div>
                        </div>

                        <!-- Step 2 -->
                        <div class="timeline-step">
                            <div class="task-box">
                                <div class="task-box-header">
                                    <h2 class="step-label">GAMBAR KASAR</h2>
                                    <div class="task-box-actions">
                                        <button class="icon-btn"><i class="fa-solid fa-pen"></i></button>
                                        <button class="icon-btn"><i class="fa-solid fa-xmark"></i></button>
                                        <span class="status-pill">REVISI</span>
                                    </div>
                                </div>
                                <h3 class="task-desc">
                                    Pembuatan sketsa denah kasar, potongan melintang, dan detail elevasi utama untuk peninjauan internal.
                                </h3>

                                <!-- Nested Revision -->
                                <div class="revision-box">
                                    <div class="revision-header">
                                        <div class="revision-title-group">
                                            <span class="rev-close-icon"><i class="fa-solid fa-xmark"></i></span>
                                            <h2 class="step-label">REVISI GAMBAR KASAR #1</h2>
                                        </div>
                                        <div class="task-box-actions">
                                            <button class="icon-btn"><i class="fa-solid fa-xmark"></i></button>
                                            <span class="status-pill">REVISI</span>
                                        </div>
                                    </div>
                                    <h3 class="task-desc" style="margin-bottom: 0; padding-left: 26px;">
                                        Penyesuaian jarak partisi ruangan dan perubahan dimensi bukaan jendela sesuai arahan klien.
                                    </h3>
                                </div>
                            </div>
                        </div>

                        <!-- Step 3 -->
                        <div class="timeline-step">
                            <div class="step-row-simple">
                                <h2 class="step-label">UPLOAD GAMBAR KASAR KE SYNOLOGY!</h2>
                                <span class="status-pill">SELESAI</span>
                            </div>
                        </div>

                        <!-- Step 4 -->
                        <div class="timeline-step">
                            <div class="task-box">
                                <div class="task-box-header">
                                    <h2 class="step-label">PROSES ESTIMASI</h2>
                                    <div class="task-box-actions">
                                        <button class="icon-btn"><i class="fa-solid fa-pen"></i></button>
                                        <button class="icon-btn"><i class="fa-solid fa-xmark"></i></button>
                                        <span class="status-pill">REVISI</span>
                                    </div>
                                </div>
                                <h3 class="task-desc">
                                    Perhitungan volume material dan penyusunan daftar kuantitas pekerjaan berdasarkan gambar kasar yang disetujui.
                                </h3>

                                <!-- Nested Revision -->
                                <div class="revision-box">
                                    <div class="revision-header">
                                        <div class="revision-title-group">
                                            <span class="rev-close-icon"><i class="fa-solid fa-xmark"></i></span>
                                            <h2 class="step-label">REVISI PROSES ESTIMASI #1</h2>
                                        </div>
                                        <div class="task-box-actions">
                                            <button class="icon-btn"><i class="fa-solid fa-xmark"></i></button>
                                            <span class="status-pill">REVISI</span>
                                        </div>
                                    </div>
                                    <h3 class="task-desc" style="margin-bottom: 0; padding-left: 26px;">
                                        Pembaruan rincian harga satuan material finishing serta penyesuaian kebutuhan struktur tambahan.
                                    </h3>
                                </div>
                            </div>
                        </div>

                        <!-- Step 5 -->
                        <div class="timeline-step">
                            <div class="step-row-simple">
                                <h2 class="step-label">UPLOAD SETELAH ESTIMASI KE SYNOLOGY!</h2>
                                <span class="status-pill">SELESAI</span>
                            </div>
                        </div>

                        <!-- Step 6 -->
                        <div class="timeline-step">
                            <div class="step-row-simple">
                                <h2 class="step-label">SELESAI</h2>
                                <span class="status-pill">SELESAI</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <!-- RIGHT: PROYEK SELESAI -->
        <section class="column-panel">
            <div class="right-top-banner">
                <h2>PROYEK SELESAI</h2>
                <button class="btn-close-banner" title="Tutup"><i class="fa-solid fa-xmark"></i></button>
            </div>

            <div class="project-card">
                <div class="project-card-header">
                    <div>
                        <h1 class="project-title">Klien2, Lokasi2</h1>
                        <h3 class="project-desc">
                            Arsip gambar kerja final dan dokumen estimasi biaya yang telah selesai diverifikasi serta diunggah ke server Synology.
                        </h3>
                    </div>
                    <div class="card-controls">
                        <button class="icon-btn" title="Edit"><i class="fa-solid fa-pen"></i></button>
                        <button class="icon-btn" onclick="this.closest('.project-card').remove()" title="Hapus"><i class="fa-solid fa-xmark"></i></button>
                        <button class="icon-btn collapse-btn" onclick="toggleCard(this)" title="Tutup/Buka">
                            <i class="fa-solid fa-chevron-up"></i>
                        </button>
                    </div>
                </div>

                <div class="timeline-wrapper">
                    <div class="timeline-step">
                        <div class="step-row-simple">
                            <h2 class="step-label">LAPORAN SURVEI</h2>
                            <span class="status-pill">SELESAI</span>
                        </div>
                    </div>

                    <div class="timeline-step">
                        <div class="task-box">
                            <div class="task-box-header">
                                <h2 class="step-label">GAMBAR KASAR</h2>
                                <div class="task-box-actions">
                                    <button class="icon-btn"><i class="fa-solid fa-pen"></i></button>
                                    <button class="icon-btn"><i class="fa-solid fa-xmark"></i></button>
                                    <span class="status-pill">SELESAI</span>
                                </div>
                            </div>
                            <h3 class="task-desc">
                                Sketsa tata letak ruang dan tampak bangunan yang telah disetujui untuk tahap perhitungan volume.
                            </h3>
                        </div>
                    </div>

                    <div class="timeline-step">
                        <div class="step-row-simple">
                            <h2 class="step-label">UPLOAD GAMBAR KASAR KE SYNOLOGY!</h2>
                            <span class="status-pill">SELESAI</span>
                        </div>
                    </div>

                    <div class="timeline-step">
                        <div class="task-box">
                            <div class="task-box-header">
                                <h2 class="step-label">PROSES ESTIMASI</h2>
                                <div class="task-box-actions">
                                    <button class="icon-btn"><i class="fa-solid fa-pen"></i></button>
                                    <button class="icon-btn"><i class="fa-solid fa-xmark"></i></button>
                                    <span class="status-pill">SELESAI</span>
                                </div>
                            </div>
                            <h3 class="task-desc">
                                Rekapitulasi kebutuhan bahan dan rincian biaya konstruksi sesuai standar spesifikasi proyek.
                            </h3>
                        </div>
                    </div>

                    <div class="timeline-step">
                        <div class="step-row-simple">
                            <h2 class="step-label">UPLOAD SETELAH ESTIMASI KE SYNOLOGY!</h2>
                            <span class="status-pill">SELESAI</span>
                        </div>
                    </div>

                    <div class="timeline-step">
                        <div class="step-row-simple">
                            <h2 class="step-label">SELESAI</h2>
                            <span class="status-pill">SELESAI</span>
                        </div>
                    </div>
                </div>
            </div>
        </section>

    </main>

    <!-- FOOTER -->
    <footer class="footer">
        &copy; Copyright by Dominikus Situngkir. All rights reserved.
    </footer>

    <script>
        // 1. Real-Time Clock & Date strictly synced to WIB (GMT+7 / Asia/Jakarta)
        function updateWIBClock() {
            const now = new Date();
            
            const dateOptions = {
                timeZone: 'Asia/Jakarta',
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric'
            };
            const formattedDate = new Intl.DateTimeFormat('id-ID', dateOptions).format(now).toUpperCase();
            
            const timeOptions = {
                timeZone: 'Asia/Jakarta',
                hour: '2-digit',
                minute: '2-digit',
                hour12: false
            };
            const formattedTime = new Intl.DateTimeFormat('id-ID', timeOptions).format(now).replace('.', ':') + ' WIB';
            
            document.getElementById('live-date').textContent = formattedDate;
            document.getElementById('live-time').textContent = formattedTime;
        }
        updateWIBClock();
        setInterval(updateWIBClock, 1000);

        // 2. Manual Profile Image Upload from Local Disk (with localStorage persistence)
        const avatarInput = document.getElementById('avatar-input');
        const avatarPreview = document.getElementById('avatar-preview');
        const avatarPlaceholder = document.getElementById('avatar-placeholder');

        const savedAvatar = localStorage.getItem('dominic_dashboard_avatar');
        if (savedAvatar) {
            avatarPreview.src = savedAvatar;
            avatarPreview.style.display = 'block';
            avatarPlaceholder.style.display = 'none';
        }

        avatarInput.addEventListener('change', function(event) {
            const file = event.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = function(e) {
                    avatarPreview.src = e.target.result;
                    avatarPreview.style.display = 'block';
                    avatarPlaceholder.style.display = 'none';
                    try {
                        localStorage.setItem('dominic_dashboard_avatar', e.target.result);
                    } catch (err) {
                        console.warn('Image too large for localStorage caching, displayed for session only.');
                    }
                };
                reader.readAsDataURL(file);
            }
        });

        // 3. Edit Real-Time Running Text Announcement
        function editAnnouncement() {
            const currentText = document.getElementById('marquee-announcement').textContent;
            const newText = prompt('Masukkan pengumuman baru untuk running text:', currentText);
            if (newText !== null && newText.trim() !== '') {
                document.getElementById('marquee-announcement').textContent = newText.trim();
            }
        }

        // 4. Add New Project Card Dynamically
        function addNewProjectPrompt() {
            const projectName = prompt('Masukkan Nama Proyek (contoh: Klien3, Lokasi3):');
            if (!projectName || projectName.trim() === '') return;

            const projectDesc = prompt('Masukkan Deskripsi Proyek:', 'Deskripsi pekerjaan survei, pembuatan gambar kasar, dan estimasi proyek.');
            const container = document.getElementById('active-projects-container');

            const card = document.createElement('div');
            card.className = 'project-card';
            card.style.marginTop = '14px';
            card.innerHTML = `
                <div class="project-card-header">
                    <div>
                        <h1 class="project-title">${projectName.trim()}</h1>
                        <h3 class="project-desc">${projectDesc ? projectDesc.trim() : ''}</h3>
                    </div>
                    <div class="card-controls">
                        <button class="icon-btn" onclick="this.closest('.project-card').remove()" title="Hapus"><i class="fa-solid fa-xmark"></i></button>
                        <button class="icon-btn collapse-btn" onclick="toggleCard(this)" title="Tutup/Buka">
                            <i class="fa-solid fa-chevron-up"></i>
                        </button>
                    </div>
                </div>
                <div class="timeline-wrapper">
                    <div class="timeline-step">
                        <div class="step-row-simple">
                            <h2 class="step-label">LAPORAN SURVEI</h2>
                            <span class="status-pill empty"></span>
                        </div>
                    </div>
                    <div class="timeline-step">
                        <div class="step-row-simple">
                            <h2 class="step-label">GAMBAR KASAR</h2>
                            <span class="status-pill empty"></span>
                        </div>
                    </div>
                    <div class="timeline-step">
                        <div class="step-row-simple">
                            <h2 class="step-label">UPLOAD GAMBAR KASAR KE SYNOLOGY!</h2>
                            <span class="status-pill empty"></span>
                        </div>
                    </div>
                    <div class="timeline-step">
                        <div class="step-row-simple">
                            <h2 class="step-label">PROSES ESTIMASI</h2>
                            <span class="status-pill empty"></span>
                        </div>
                    </div>
                    <div class="timeline-step">
                        <div class="step-row-simple">
                            <h2 class="step-label">UPLOAD SETELAH ESTIMASI KE SYNOLOGY!</h2>
                            <span class="status-pill empty"></span>
                        </div>
                    </div>
                    <div class="timeline-step">
                        <div class="step-row-simple">
                            <h2 class="step-label">SELESAI</h2>
                            <span class="status-pill empty"></span>
                        </div>
                    </div>
                </div>
            `;
            container.prepend(card);
        }

        // 5. Toggle Accordion Collapse
        function toggleCard(btn) {
            const card = btn.closest('.project-card');
            const timeline = card.querySelector('.timeline-wrapper');
            const icon = btn.querySelector('i');
            if (timeline.style.display === 'none') {
                timeline.style.display = 'flex';
                icon.classList.replace('fa-chevron-down', 'fa-chevron-up');
            } else {
                timeline.style.display = 'none';
                icon.classList.replace('fa-chevron-up', 'fa-chevron-down');
            }
        }
    </script>
</body>
</html>
"""


@app.route("/")
def index():
    return render_template_string(HTML_TEMPLATE)


if __name__ == "__main__":
    app.run(debug=True, port=5000)
