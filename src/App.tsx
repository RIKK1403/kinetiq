/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { KinetiqProvider, useKinetiq } from './context/KinetiqContext';
import { AdminServiceDeskView } from './views/AdminServiceDeskView';
import { BuatTiketBaruView } from './views/BuatTiketBaruView';
import { DashboardPelatihView } from './views/DashboardPelatihView';
import { DetailTiketView } from './views/DetailTiketView';
import { FeedbackView } from './views/FeedbackView';
import { LoginView } from './views/LoginView';
import { ProfilView } from './views/ProfilView';
import { PusatBantuanView } from './views/PusatBantuanView';
import { RencanaLatihanView } from './views/RencanaLatihanView';
import { RisikoCederaView } from './views/RisikoCederaView';
import { TesPerformaView } from './views/TesPerformaView';
import { UpdateBanner } from './components/UpdateBanner';
import { ROLE_DEFAULT_ROUTE, ROLE_LABELS } from './utils/rbac';

function KinetiqRouter() {
  const { currentUser, route, canAccess, navigate, deniedRoute, clearDeniedRoute } =
    useKinetiq();

  if (!currentUser) {
    return <LoginView />;
  }

  const effectiveDenied = deniedRoute || !canAccess(route);
  if (effectiveDenied && route === 'admin-desk') {
    return (
      <div className="min-h-screen bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex items-center justify-center p-gutter-lg">
        <div className="max-w-md w-full rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-critical/60 p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
          <span className="w-12 h-12 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container inline-flex items-center justify-center">
            <span className="material-symbols-outlined text-[26px]" aria-hidden="true">
              lock
            </span>
          </span>
          <h1 className="font-headline text-headline-md">Akses Halaman Dibatasi</h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Halaman Admin Service Desk hanya tersedia untuk role Admin Support. Anda masuk sebagai{' '}
            <strong>{ROLE_LABELS[currentUser.role]}</strong>.
          </p>
          <button
            type="button"
            onClick={() => {
              clearDeniedRoute();
              navigate(ROLE_DEFAULT_ROUTE[currentUser.role]);
            }}
            className="min-h-[44px] rounded-full bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container px-gutter-xl py-gutter-sm font-label text-label-lg"
          >
            Kembali ke Halaman Utama
          </button>
        </div>
      </div>
    );
  }

  switch (route) {
    case 'kesiapan':
      return <DashboardPelatihView />;
    case 'rencana':
      return <RencanaLatihanView />;
    case 'tren':
      return <RisikoCederaView />;
    case 'tes':
      return <TesPerformaView />;
    case 'feedback':
      return <FeedbackView />;
    case 'bantuan':
      return <PusatBantuanView />;
    case 'buat-tiket':
      return <BuatTiketBaruView />;
    case 'detail-tiket':
      return <DetailTiketView />;
    case 'profil':
      return <ProfilView />;
    case 'admin-desk':
      return <AdminServiceDeskView />;
    default:
      return <DashboardPelatihView />;
  }
}

export default function App() {
  return (
    <KinetiqProvider>
      <KinetiqRouter />
      <UpdateBanner />
    </KinetiqProvider>
  );
}
