import type { ProfileState } from '../types';

export const INITIAL_PROFILE: ProfileState = {
  name: 'Raka Pratama',
  initials: 'RP',
  roleTitle: 'Pelari Jarak Jauh',
  handle: '@rakapratama',
  statusLabel: 'OPTIMAL',
  vo2Max: '61.4',
  restingHr: '48 bpm',
  baselineHrv: '68 ms',
  weeklyDistanceTarget: '65 km',
  sleepDurationTarget: '8.0 jam',
  maxHr: '191 bpm',
  garminSyncLabel: 'Tersinkron · 12 mnt lalu',
  garminBattery: '84%',
  polarStatusLabel: 'Siaga · Bluetooth BLE',
  polarBattery: '92%',
  preferences: {
    autoAdaptPlan: true,
    acwrRiskAlert: true,
    shareTelemetryCoach: true,
    dailyRecoveryReminder: false,
  },
};
