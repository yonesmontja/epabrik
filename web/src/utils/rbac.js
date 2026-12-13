/**
 * Frontend RBAC helper — consumes server-provided `auth.rbac` from /api/auth/login & /api/auth/me,
 * with exact client-side fallback matching backend/src/config/rbac.js so UI never flashes unauthorized menus.
 */

const ALL_MENUS = [
  'dashboard',
  'kerangka',
  'automations',
  'ai_wa',
  'formulasi',
  'produksi',
  'stok',
  'penjualan',
  'mesin',
  'sdm',
  'tugas',
  'gdrive',
  'stes',
];

const FALLBACK_MENUS_BY_ROLE = {
  admin: ALL_MENUS,
  direktur: ALL_MENUS,
  manajer_proyek: ALL_MENUS,
  pj_pabrik: ALL_MENUS,
  supervisor: ['dashboard', 'kerangka', 'ai_wa', 'formulasi', 'produksi', 'stok', 'mesin', 'sdm', 'tugas'],
  keuangan: ['dashboard', 'kerangka', 'formulasi', 'stok', 'penjualan', 'tugas'],
  penjualan: ['dashboard', 'stok', 'penjualan', 'sdm', 'tugas'],
  operator: ['dashboard', 'formulasi', 'produksi', 'stok', 'mesin', 'sdm', 'tugas'],
  staf_uji_coba: ['dashboard', 'formulasi', 'produksi', 'stok', 'mesin', 'sdm', 'tugas'],
};

const FALLBACK_DASHBOARD_BY_ROLE = {
  admin: {
    mode_label: 'Eksekutif Penuh (Super Admin)',
    show_production_kpi: true,
    show_yield_kpi: true,
    show_finished_stock_kpi: true,
    show_cash_kpi: true,
    show_trend_chart: true,
    show_stock_chart: true,
    show_stock_value_rp: true,
    show_target_scenarios: true,
    show_formula_summary: true,
    show_hpp_gpm: true,
    show_custom_charts: true,
    show_card_exports: true,
    show_wa_report: true,
  },
  direktur: {
    mode_label: 'Eksekutif & Eskalasi Tertinggi (Direktur)',
    show_production_kpi: true,
    show_yield_kpi: true,
    show_finished_stock_kpi: true,
    show_cash_kpi: true,
    show_trend_chart: true,
    show_stock_chart: true,
    show_stock_value_rp: true,
    show_target_scenarios: true,
    show_formula_summary: true,
    show_hpp_gpm: true,
    show_custom_charts: true,
    show_card_exports: true,
    show_wa_report: true,
  },
  manajer_proyek: {
    mode_label: 'Manajer Proyek & Formulator',
    show_production_kpi: true,
    show_yield_kpi: true,
    show_finished_stock_kpi: true,
    show_cash_kpi: true,
    show_trend_chart: true,
    show_stock_chart: true,
    show_stock_value_rp: true,
    show_target_scenarios: true,
    show_formula_summary: true,
    show_hpp_gpm: true,
    show_custom_charts: true,
    show_card_exports: true,
    show_wa_report: true,
  },
  pj_pabrik: {
    mode_label: 'Operasional Pabrik & PJ (Nabire)',
    show_production_kpi: true,
    show_yield_kpi: true,
    show_finished_stock_kpi: true,
    show_cash_kpi: false,
    show_trend_chart: true,
    show_stock_chart: true,
    show_stock_value_rp: false,
    show_target_scenarios: true,
    show_formula_summary: true,
    show_hpp_gpm: false,
    show_custom_charts: true,
    show_card_exports: true,
    show_wa_report: true,
  },
  supervisor: {
    mode_label: 'Supervisi Produksi, QC & Mesin',
    show_production_kpi: true,
    show_yield_kpi: true,
    show_finished_stock_kpi: true,
    show_cash_kpi: false,
    show_trend_chart: true,
    show_stock_chart: true,
    show_stock_value_rp: false,
    show_target_scenarios: true,
    show_formula_summary: true,
    show_hpp_gpm: false,
    show_custom_charts: false,
    show_card_exports: true,
    show_wa_report: true,
  },
  keuangan: {
    mode_label: 'Keuangan, Kas & Pengadaan',
    show_production_kpi: true,
    show_yield_kpi: false,
    show_finished_stock_kpi: true,
    show_cash_kpi: true,
    show_trend_chart: false,
    show_stock_chart: true,
    show_stock_value_rp: true,
    show_target_scenarios: false,
    show_formula_summary: true,
    show_hpp_gpm: true,
    show_custom_charts: true,
    show_card_exports: true,
    show_wa_report: false,
  },
  penjualan: {
    mode_label: 'Komersial, Penjualan & Agen',
    show_production_kpi: false,
    show_yield_kpi: false,
    show_finished_stock_kpi: true,
    show_cash_kpi: false,
    show_trend_chart: false,
    show_stock_chart: false,
    show_stock_value_rp: false,
    show_target_scenarios: false,
    show_formula_summary: false,
    show_hpp_gpm: false,
    show_custom_charts: false,
    show_card_exports: true,
    show_wa_report: false,
  },
  operator: {
    mode_label: 'Operasional Lapangan (Operator)',
    show_production_kpi: true,
    show_yield_kpi: true,
    show_finished_stock_kpi: true,
    show_cash_kpi: false,
    show_trend_chart: true,
    show_stock_chart: true,
    show_stock_value_rp: false,
    show_target_scenarios: false,
    show_formula_summary: true,
    show_hpp_gpm: false,
    show_custom_charts: false,
    show_card_exports: false,
    show_wa_report: false,
  },
  staf_uji_coba: {
    mode_label: 'Pendampingan & K3 (Staf Uji Coba)',
    show_production_kpi: true,
    show_yield_kpi: true,
    show_finished_stock_kpi: true,
    show_cash_kpi: false,
    show_trend_chart: true,
    show_stock_chart: true,
    show_stock_value_rp: false,
    show_target_scenarios: false,
    show_formula_summary: false,
    show_hpp_gpm: false,
    show_custom_charts: false,
    show_card_exports: false,
    show_wa_report: false,
  },
};

export function resolveRbac(auth) {
  const role = String(auth?.user?.role || 'staf_uji_coba').toLowerCase();
  if (auth?.rbac && auth.rbac.role === role) {
    return auth.rbac;
  }
  return {
    role,
    is_super_admin: role === 'admin',
    menus: FALLBACK_MENUS_BY_ROLE[role] || FALLBACK_MENUS_BY_ROLE.staf_uji_coba,
    dashboard: FALLBACK_DASHBOARD_BY_ROLE[role] || FALLBACK_DASHBOARD_BY_ROLE.staf_uji_coba,
    capabilities: {
      manage_users: role === 'admin',
      view_wa_report: ['admin', 'direktur', 'manajer_proyek', 'pj_pabrik', 'supervisor'].includes(role),
      view_hpp_gpm: ['admin', 'direktur', 'manajer_proyek', 'keuangan'].includes(role),
      view_stock_rp: ['admin', 'direktur', 'manajer_proyek', 'keuangan'].includes(role),
      view_dissertation: ['admin', 'direktur', 'manajer_proyek'].includes(role),
      view_cash_expenses: ['admin', 'direktur', 'manajer_proyek', 'pj_pabrik', 'keuangan'].includes(role),
      input_sales_expense: ['admin', 'direktur', 'manajer_proyek', 'pj_pabrik', 'keuangan'].includes(role),
      input_production: ['admin', 'manajer_proyek', 'pj_pabrik', 'supervisor', 'operator'].includes(role),
      operate_main_machines: ['admin', 'manajer_proyek', 'pj_pabrik', 'supervisor', 'operator'].includes(role),
      release_emergency_stop: ['admin', 'direktur', 'manajer_proyek', 'pj_pabrik'].includes(role),
      view_all_hr: ['admin', 'direktur', 'manajer_proyek', 'pj_pabrik', 'supervisor'].includes(role),
      manage_hr: ['admin', 'direktur', 'manajer_proyek', 'pj_pabrik'].includes(role),
      view_all_audit: ['admin', 'direktur', 'manajer_proyek'].includes(role),
    },
  };
}

export function canAccessMenu(rbac, menuId) {
  if (!rbac) return false;
  if (rbac.is_super_admin || rbac.role === 'admin') return true;
  return Array.isArray(rbac.menus) && rbac.menus.includes(menuId);
}

export function canDo(rbac, capability) {
  if (!rbac) return false;
  if (rbac.is_super_admin || rbac.role === 'admin') return true;
  return Boolean(rbac.capabilities?.[capability]);
}
