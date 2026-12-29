import { useState } from 'react';
import {
  ArrowRight,
  Box,
  Building2,
  Database,
  Download,
  Eye,
  FileSpreadsheet,
  FolderKanban,
  Layers,
  MapPin,
} from 'lucide-react';
import { GlbPreviewCanvas } from '../scene/GlbPreviewCanvas';
import {
  GLB_CATALOG_MODELS,
  type AppView,
  type Builtin3DShape,
} from '../../types/asset';

interface LandingPageProps {
  totalAssets: number;
  totalRooms: number;
  totalCategories: number;
  onNavigate: (view: AppView, masterTab?: 'assets' | 'categories' | 'catalog3d') => void;
  onPlaceGlbIn3D: (shape: Builtin3DShape) => void;
}

const HERO_FEATURED_SHAPES: Builtin3DShape[] = [
  'printer',
  'ozonizer',
  'scanner',
  'pc',
  'laptop',
  'desk',
  'chair',
  'partisi',
  'lemari_kayu',
  'ups',
  'mesin_ketik',
  'kamera',
];

const FEATURES = [
  {
    icon: Layers,
    title: 'Multi-Ruangan & Mode X-Ray',
    desc: 'Kelola banyak ruangan kantor dalam satu aplikasi. Aktifkan Mode X-Ray untuk memantau aset di dalam laci, bawah meja, dan lemari arsip.',
  },
  {
    icon: Box,
    title: `${GLB_CATALOG_MODELS.length} Model Aset 3D .glb Lengkap`,
    desc: 'Mencakup seluruh aset KIR: printer, scanner, ozonizer, PC AIO, laptop, meja, kursi, partisi, lemari sliding, kabinet atas, AC, dispenser, UPS, hingga roller blind.',
  },
  {
    icon: FolderKanban,
    title: 'Master Data & Kategori Fleksibel',
    desc: 'Ubah data aset lintas ruangan dan susun Master Kategori lengkap dengan prefix kode serta model 3D default secara terpusat.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Impor Otomatis Excel Format KIR',
    desc: 'Unggah langsung file Kartu Inventaris Ruangan (KIR) Excel/CSV per ruangan — sistem otomatis membaca nama ruangan, ID KIB, kondisi, kategori & model .glb.',
  },
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Siapkan Ruangan & Master Kategori',
    desc: 'Pilih template ruang kerja, tambahkan ruangan baru, atau atur master kategori inventaris melalui menu Master Data.',
  },
  {
    num: '02',
    title: 'Impor Excel KIR atau Taruh Objek .glb',
    desc: 'Unggah file Excel KIR / CSV per ruangan secara otomatis, atau klik langsung lantai, meja, dan lemari untuk menaruh pin beserta model .glb.',
  },
  {
    num: '03',
    title: 'Audit Visual, X-Ray & Ekspor',
    desc: 'Cari aset berdasarkan ID KIB, kondisi, atau lokasi penyimpanan, pantau isi lemari dengan Mode X-Ray, lalu unduh laporan CSV atau cadangan JSON.',
  },
];

export function LandingPage({
  totalAssets,
  totalRooms,
  totalCategories,
  onNavigate,
  onPlaceGlbIn3D,
}: LandingPageProps) {
  const [heroShape, setHeroShape] = useState<Builtin3DShape>('printer');

  const activeModel =
    GLB_CATALOG_MODELS.find((m) => m.shape === heroShape) ?? GLB_CATALOG_MODELS[0];

  const heroChipModels = HERO_FEATURED_SHAPES.map((s) =>
    GLB_CATALOG_MODELS.find((m) => m.shape === s)
  ).filter((m): m is (typeof GLB_CATALOG_MODELS)[number] => Boolean(m));

  const extraModelCount = Math.max(0, GLB_CATALOG_MODELS.length - heroChipModels.length);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="landing-page" id="landing-top">
      {/* Sticky Architectural Navigation */}
      <header className="landing-nav">
        <div className="landing-nav__inner">
          <button
            type="button"
            className="landing-brand"
            onClick={() => scrollToSection('landing-top')}
          >
            <span className="topbar__logo" aria-hidden="true">
              <Building2 size={18} />
            </span>
            <span className="landing-brand__text">
              <strong>Peta Aset Kantor 3D</strong>
              <span>Inventaris Spasial &amp; Master Data KIR</span>
            </span>
          </button>

          <nav className="landing-nav__links" aria-label="Navigasi beranda">
            <button type="button" onClick={() => scrollToSection('section-fitur')}>
              Fitur Utama
            </button>
            <button type="button" onClick={() => scrollToSection('section-katalog')}>
              Katalog {GLB_CATALOG_MODELS.length} Model .glb
            </button>
            <button type="button" onClick={() => scrollToSection('section-alur')}>
              Alur Kerja
            </button>
          </nav>

          <div className="landing-nav__actions">
            <button
              id="btn-landing-nav-master"
              type="button"
              className="btn"
              onClick={() => onNavigate('master', 'assets')}
            >
              <Database size={14} />
              <span>Master Data</span>
            </button>
            <button
              id="btn-landing-nav-map"
              type="button"
              className="btn btn--primary"
              onClick={() => onNavigate('map')}
            >
              <span>Buka Peta 3D</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </header>

      <main className="landing-main">
        {/* Hero Section */}
        <section className="landing-hero">
          <div className="landing-hero__copy">
            <span className="landing-kicker">SISTEM INVENTARIS SPASIAL 3D · FORMAT KIR</span>
            <h1 className="landing-hero__title">
              Pemetaan Aset Kantor 3D yang Akurat &amp; Terstruktur
            </h1>
            <p className="landing-hero__desc">
              Visualisasikan seluruh inventaris KIR ruang kerja dalam denah 3D interaktif — lengkap
              dengan {GLB_CATALOG_MODELS.length} model .glb aset kantor, deteksi aset dalam laci
              &amp; lemari lewat Mode X-Ray, serta sinkronisasi Excel KIR otomatis.
            </p>

            <div className="landing-hero__cta">
              <button
                id="btn-hero-open-map"
                type="button"
                className="btn btn--primary btn--lg"
                onClick={() => onNavigate('map')}
              >
                <MapPin size={16} />
                <span>Buka Peta 3D</span>
              </button>
              <button
                id="btn-hero-open-master"
                type="button"
                className="btn btn--lg"
                onClick={() => onNavigate('master', 'assets')}
              >
                <Database size={16} />
                <span>Kelola Master Data</span>
              </button>
            </div>

            <div className="landing-stats" aria-label="Ringkasan data ruang kerja saat ini">
              <div className="landing-stat">
                <strong>{totalAssets}</strong>
                <span>Aset KIR Terpetakan</span>
              </div>
              <div className="landing-stat">
                <strong>{totalRooms}</strong>
                <span>Ruangan Aktif</span>
              </div>
              <div className="landing-stat">
                <strong>{totalCategories}</strong>
                <span>Master Kategori</span>
              </div>
              <div className="landing-stat">
                <strong>{GLB_CATALOG_MODELS.length}</strong>
                <span>Model .glb Bawaan</span>
              </div>
            </div>
          </div>

          {/* Interactive 3D Studio Showcase */}
          <div className="landing-hero__showcase">
            <div className="hero-stage-card">
              <div className="hero-stage-card__head">
                <div>
                  <span className="hero-stage-card__tag">
                    {activeModel.defaultCategory ?? 'Model 3D'}
                  </span>
                  <h2>{activeModel.label.replace(' (.glb)', '')}</h2>
                </div>
                <button
                  id="btn-hero-place-model"
                  type="button"
                  className="btn btn--primary"
                  style={{ height: '30px', padding: '0 10px', fontSize: '12px' }}
                  onClick={() => onPlaceGlbIn3D(activeModel.shape)}
                >
                  <MapPin size={13} />
                  <span>Pasang di 3D</span>
                </button>
              </div>

              {activeModel.glbPath && (
                <GlbPreviewCanvas glbPath={activeModel.glbPath} height={300} />
              )}

              <div className="hero-stage-card__meta">
                <code>{activeModel.glbPath}</code>
                <span>Seret untuk putar 360° · Scroll untuk zoom</span>
              </div>

              <div className="hero-model-chips" role="group" aria-label="Pilih pratinjau model 3D">
                {heroChipModels.map((model) => {
                  const shortName = model.label
                    .replace(' (.glb)', '')
                    .replace(' Multifungsi', '')
                    .replace(' Dokumen ADF', '')
                    .replace(' / Air Purifier', '')
                    .replace(' Kerja Kayu', '')
                    .replace(' Kerja Putar', '')
                    .replace(' / Sekat Meja', '')
                    .replace(' Sliding', '')
                    .replace(' Cadangan Daya', '')
                    .replace(' Manual', '')
                    .replace(' DSLR / Mirrorless', '')
                    .replace('Notebook / ', '');
                  const isActive = model.shape === activeModel.shape;
                  return (
                    <button
                      key={model.shape}
                      id={`btn-hero-chip-${model.shape}`}
                      type="button"
                      className={`hero-model-chip ${isActive ? 'is-active' : ''}`}
                      onClick={() => setHeroShape(model.shape)}
                    >
                      {shortName}
                    </button>
                  );
                })}
                {extraModelCount > 0 && (
                  <button
                    type="button"
                    className="hero-model-chip"
                    onClick={() => scrollToSection('section-katalog')}
                  >
                    +{extraModelCount} Lainnya
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Feature Grid */}
        <section className="landing-section" id="section-fitur">
          <div className="landing-section__head">
            <span className="landing-kicker">FITUR UTAMA</span>
            <h2>Dirancang untuk Inventarisasi KIR Kantor Modern</h2>
            <p>
              Semua perangkat pemetaan ruangan 3D, manajemen kategori, dan integrasi spreadsheet
              KIR berjalan langsung di browser tanpa konfigurasi server tambahan.
            </p>
          </div>

          <div className="landing-features-grid">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <article key={feat.title} className="landing-feature-card">
                  <div className="landing-feature-card__icon" aria-hidden="true">
                    <Icon size={18} />
                  </div>
                  <h3>{feat.title}</h3>
                  <p>{feat.desc}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Full 23 GLB Asset Catalog */}
        <section className="landing-section" id="section-katalog">
          <div className="landing-section__head landing-section__head--split">
            <div>
              <span className="landing-kicker">KATALOG ASET 3D (.GLB)</span>
              <h2>{GLB_CATALOG_MODELS.length} Model Aset KIR Siap Pasang &amp; Unduh</h2>
              <p>
                Seluruh jenis aset KIR tersedia sebagai file biner glTF 2.0 ringan di folder{' '}
                <code>public/models/</code> — dilengkapi pula file ruang utuh{' '}
                <code>public/office.glb</code>.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <a
                href="/office.glb"
                download
                className="btn"
                style={{ textDecoration: 'none' }}
              >
                <Download size={14} />
                <span>Unduh Ruang (office.glb)</span>
              </a>
              <button
                id="btn-landing-open-catalog"
                type="button"
                className="btn btn--primary"
                onClick={() => onNavigate('master', 'catalog3d')}
              >
                <Box size={14} />
                <span>Buka Katalog di Master Data</span>
              </button>
            </div>
          </div>

          <div className="landing-catalog-grid">
            {GLB_CATALOG_MODELS.map((model) => (
              <article key={model.shape} className="landing-catalog-card">
                <div className="landing-catalog-card__top">
                  <strong>{model.label.replace(' (.glb)', '')}</strong>
                  <code>{model.glbPath?.replace('/models/', '')}</code>
                </div>
                <p>{model.description}</p>
                <div className="landing-catalog-card__foot">
                  <span className="placement-chip">{model.defaultCategory}</span>
                  <div className="landing-catalog-card__btns">
                    <button
                      type="button"
                      className="btn btn--ghost"
                      style={{ height: '28px', padding: '0 8px', fontSize: '11.5px' }}
                      onClick={() => {
                        setHeroShape(model.shape);
                        scrollToSection('landing-top');
                      }}
                    >
                      <Eye size={12} />
                      <span>Lihat</span>
                    </button>
                    {model.glbPath && (
                      <a
                        href={model.glbPath}
                        download
                        className="btn btn--ghost"
                        style={{
                          height: '28px',
                          padding: '0 8px',
                          fontSize: '11.5px',
                          textDecoration: 'none',
                        }}
                      >
                        <Download size={12} />
                        <span>.glb</span>
                      </a>
                    )}
                    <button
                      type="button"
                      className="btn btn--primary"
                      style={{ height: '28px', padding: '0 10px', fontSize: '11.5px' }}
                      onClick={() => onPlaceGlbIn3D(model.shape)}
                    >
                      <span>Pasang</span>
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Workflow Strip */}
        <section className="landing-section" id="section-alur">
          <div className="landing-section__head">
            <span className="landing-kicker">ALUR KERJA</span>
            <h2>Tiga Langkah Kelola Peta Aset KIR</h2>
          </div>

          <div className="landing-steps-grid">
            {WORKFLOW_STEPS.map((step) => (
              <div key={step.num} className="landing-step-card">
                <span className="landing-step-card__num">{step.num}</span>
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Closing Action Band */}
        <section className="landing-cta-band">
          <div>
            <h2>Mulai Petakan Inventaris Ruangan Anda</h2>
            <p>
              Seluruh perubahan tersimpan otomatis di browser dan siap diekspor ke Excel/CSV atau
              cadangan penuh JSON.
            </p>
          </div>
          <div className="landing-cta-band__actions">
            <button
              type="button"
              className="btn btn--lg"
              onClick={() => onNavigate('master', 'categories')}
            >
              <FolderKanban size={15} />
              <span>Edit Master Kategori</span>
            </button>
            <button
              type="button"
              className="btn btn--primary btn--lg"
              onClick={() => onNavigate('map')}
            >
              <span>Masuk ke Peta 3D</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer__inner">
          <span>Peta Aset Kantor 3D · Inventaris Visual Multi-Ruangan &amp; KIR</span>
          <span>Penyimpanan Lokal Otomatis · {GLB_CATALOG_MODELS.length} Model .glb + office.glb</span>
        </div>
      </footer>
    </div>
  );
}
