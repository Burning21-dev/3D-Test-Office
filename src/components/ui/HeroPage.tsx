import { useState } from 'react';
import {
  ArrowRight,
  Box,
  Building2,
  Database,
  Download,
  MapPin,
  SlidersHorizontal,
} from 'lucide-react';
import { GlbPreviewCanvas } from '../scene/GlbPreviewCanvas';
import {
  GLB_CATALOG_MODELS,
  type AppView,
  type Builtin3DShape,
} from '../../types/asset';

interface HeroPageProps {
  totalAssets: number;
  totalRooms: number;
  totalCategories: number;
  activeRoomName: string;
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

export function HeroPage({
  totalAssets,
  totalRooms,
  totalCategories,
  activeRoomName,
  onNavigate,
  onPlaceGlbIn3D,
}: HeroPageProps) {
  const [heroShape, setHeroShape] = useState<Builtin3DShape>('printer');

  const activeModel =
    GLB_CATALOG_MODELS.find((m) => m.shape === heroShape) ?? GLB_CATALOG_MODELS[0];

  const heroChipModels = HERO_FEATURED_SHAPES.map((s) =>
    GLB_CATALOG_MODELS.find((m) => m.shape === s)
  ).filter((m): m is (typeof GLB_CATALOG_MODELS)[number] => Boolean(m));

  const extraModelCount = Math.max(0, GLB_CATALOG_MODELS.length - heroChipModels.length);

  return (
    <div className="hero-page view-enter">
      {/* Minimal Architectural Header */}
      <header className="hero-nav">
        <div className="hero-nav__inner">
          <div className="landing-brand">
            <span className="topbar__logo" aria-hidden="true">
              <Building2 size={18} />
            </span>
            <span className="landing-brand__text">
              <strong>Peta Aset Kantor 3D</strong>
              <span>{activeRoomName} · Inventaris Spasial</span>
            </span>
          </div>

          <nav className="hero-nav__actions" aria-label="Navigasi utama">
            <button
              id="btn-hero-nav-master"
              type="button"
              className="btn btn--ghost"
              onClick={() => onNavigate('master', 'assets')}
            >
              <Database size={14} />
              <span>Master Data</span>
            </button>
            <button
              id="btn-hero-nav-settings"
              type="button"
              className="btn btn--ghost"
              onClick={() => onNavigate('settings')}
            >
              <SlidersHorizontal size={14} />
              <span>Pengaturan</span>
            </button>
            <button
              id="btn-hero-nav-map"
              type="button"
              className="btn btn--primary"
              onClick={() => onNavigate('map')}
            >
              <span>Buka Peta 3D</span>
              <ArrowRight size={14} />
            </button>
          </nav>
        </div>
      </header>

      {/* Dedicated Full-Viewport Hero Stage */}
      <main className="hero-viewport">
        <section className="hero-grid">
          <div className="hero-copy hero-stagger-1">
            <span className="landing-kicker">SISTEM INVENTARIS SPASIAL 3D · FORMAT KIR</span>
            <h1 className="hero-copy__title">
              Pemetaan Aset Kantor 3D yang Akurat &amp; Terstruktur
            </h1>
            <p className="hero-copy__desc">
              Pantau seluruh aset ruang kerja dalam denah 3D interaktif — lengkap dengan{' '}
              {GLB_CATALOG_MODELS.length} model .glb aset KIR, Mode X-Ray untuk laci &amp; lemari,
              Master Data terpusat, serta impor otomatis file Excel KIR.
            </p>

            <div className="hero-copy__actions">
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
                <span>Master Data</span>
              </button>
              <button
                id="btn-hero-open-settings"
                type="button"
                className="btn btn--ghost btn--lg"
                onClick={() => onNavigate('settings')}
              >
                <SlidersHorizontal size={16} />
                <span>Pengaturan</span>
              </button>
            </div>

            <div className="landing-stats" aria-label="Ringkasan data ruang kerja">
              <div className="landing-stat">
                <strong>{totalAssets}</strong>
                <span>Aset KIR</span>
              </div>
              <div className="landing-stat">
                <strong>{totalRooms}</strong>
                <span>Ruangan</span>
              </div>
              <div className="landing-stat">
                <strong>{totalCategories}</strong>
                <span>Kategori</span>
              </div>
              <div className="landing-stat">
                <strong>{GLB_CATALOG_MODELS.length}</strong>
                <span>Model .glb</span>
              </div>
            </div>
          </div>

          <div className="hero-showcase hero-stagger-2">
            <div className="hero-stage-card">
              <div className="hero-stage-card__head">
                <div key={activeModel.shape} className="tab-panel-animate">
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
                <GlbPreviewCanvas glbPath={activeModel.glbPath} height={310} />
              )}

              <div className="hero-stage-card__meta">
                <code>{activeModel.glbPath}</code>
                <button
                  id="btn-hero-view-all-glb"
                  type="button"
                  className="hero-inline-link"
                  onClick={() => onNavigate('master', 'catalog3d')}
                >
                  <Box size={12} />
                  <span>Katalog {GLB_CATALOG_MODELS.length} Model .glb</span>
                  <ArrowRight size={12} />
                </button>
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
                    onClick={() => onNavigate('master', 'catalog3d')}
                  >
                    +{extraModelCount} Lainnya
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Subtle Anchored Bottom Bar */}
      <footer className="hero-footer">
        <div className="hero-footer__inner">
          <span>Penyimpanan Lokal Otomatis · Dukungan Excel KIR, CSV, JSON &amp; Model 3D .glb</span>
          <a href="/office.glb" download className="hero-footer__link">
            <Download size={12} />
            <span>Unduh Ruang (office.glb)</span>
          </a>
        </div>
      </footer>
    </div>
  );
}
