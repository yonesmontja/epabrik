/**
 * Role-Based Access Control (RBAC) — Single Source of Truth
 * ePabrik MARTEN · PT Kampung Papua Global (KPG), Wonorejo, Nabire
 *
 * Prinsip Utama:
 * - Super Akses (100% penuh) hanya dimiliki role `admin`.
 * - Semua role lainnya dibatasi ketat sesuai fungsi & tanggung jawab (least-privilege),
 *   ditegakkan seragam pada Backend REST API (403 Forbidden + masking data sensitif),
 *   Portal Web (React), dan Aplikasi Android (Flutter).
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

const ALL_ANDROID_TABS = ['home', 'mixing', 'production', 'stock', 'operations'];
const ALL_ANDROID_OPS_SUBTABS = ['sales', 'pln', 'tasks', 'stes'];
const ALL_CUSTOM_DATASETS = ['production', 'inventory', 'sales', 'formulas', 'hr', 'outages', 'tasks'];

function makeCapabilities(overrides = {}) {
  return {
    manage_users: false,
    edit_config: false,
    edit_material_prices: false,

    // Formulasi
    view_formulasi: false,
    view_hpp_gpm: false,

    // Produksi & QC
    view_production: false,
    input_production: false,
    verify_production: false,
    delete_production: false,
    manage_qc_release: false,
    input_preprocess: false,
    export_production_csv: false,
    view_traceability: false,

    // Gudang & Stok
    view_inventory: false,
    view_stock_rp: false,
    input_stock_receipt: false,
    verify_stock_receipt: false,
    delete_stock_receipt: false,

    // Penjualan, Kas & FORM_PR
    view_sales: false,
    view_cash_expenses: false,
    input_sales_order: false,
    input_sales_expense: false,
    edit_sales: false,
    delete_sales: false,
    manage_customers: false,
    view_pr: false,
    create_pr: false,
    approve_pr_standard: false, // <= Rp 2,5 jt
    approve_pr_high: false,     // > Rp 2,5 jt

    // Mesin, PLN & K3
    view_machines: false,
    operate_main_machines: false, // dilarang untuk staf_uji_coba (Jerry)
    manage_maintenance: false,
    input_loto_pln: false,
    activate_emergency_stop: false,
    release_emergency_stop: false,

    // SDM & TDU
    view_all_hr: false,
    manage_hr: false,
    manage_hr_tdu: false,
    input_own_logbook: true,

    // Kerangka Bisnis & QMS
    view_framework: false,
    manage_framework_qms: false,
    manage_framework_strategic: false,
    manage_framework_vendors: false,

    // Otomasi Belakang Layar
    view_automations: false,
    run_automations: false,
    manage_automations: false,

    // AI Hub
    view_ai_hub: false,
    use_ai_wa: false,
    commit_ai_wa: false,
    manage_dynamic_schemas: false,

    // Konektor GDrive & Sheets
    view_gdrive: false,
    sync_gdrive: false,
    edit_gdrive_config: false,

    // Tugas 4W1H
    view_tasks: true,
    create_tasks: false,
    update_tasks: false,
    delete_tasks: false,

    // Dokumen STES, Spesifikasi Awal & Disertasi S3
    view_stes_specs: false,
    view_dissertation: false,
    manage_stes_dissertation: false,
    feedback_dissertation: false,

    // Laporan & Audit Trail
    view_wa_report: false,
    view_all_audit: false,

    ...overrides,
  };
}

const ROLE_POLICIES = {
  admin: {
    role: 'admin',
    label: 'Super Administrator',
    tier: 0,
    description: 'Super Akses Penuh (100% seluruh menu, dashboard eksekutif, form CRUD, manajemen user & role, otomasi, konektor, dan audit trail global).',
    is_super_admin: true,
    menus: [...ALL_MENUS],
    android_tabs: [...ALL_ANDROID_TABS],
    android_ops_subtabs: [...ALL_ANDROID_OPS_SUBTABS],
    custom_datasets: [...ALL_CUSTOM_DATASETS],
    dashboard: {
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
    capabilities: makeCapabilities({
      manage_users: true,
      edit_config: true,
      edit_material_prices: true,
      view_formulasi: true,
      view_hpp_gpm: true,
      view_production: true,
      input_production: true,
      verify_production: true,
      delete_production: true,
      manage_qc_release: true,
      input_preprocess: true,
      export_production_csv: true,
      view_traceability: true,
      view_inventory: true,
      view_stock_rp: true,
      input_stock_receipt: true,
      verify_stock_receipt: true,
      delete_stock_receipt: true,
      view_sales: true,
      view_cash_expenses: true,
      input_sales_order: true,
      input_sales_expense: true,
      edit_sales: true,
      delete_sales: true,
      manage_customers: true,
      view_pr: true,
      create_pr: true,
      approve_pr_standard: true,
      approve_pr_high: true,
      view_machines: true,
      operate_main_machines: true,
      manage_maintenance: true,
      input_loto_pln: true,
      activate_emergency_stop: true,
      release_emergency_stop: true,
      view_all_hr: true,
      manage_hr: true,
      manage_hr_tdu: true,
      view_framework: true,
      manage_framework_qms: true,
      manage_framework_strategic: true,
      manage_framework_vendors: true,
      view_automations: true,
      run_automations: true,
      manage_automations: true,
      view_ai_hub: true,
      use_ai_wa: true,
      commit_ai_wa: true,
      manage_dynamic_schemas: true,
      view_gdrive: true,
      sync_gdrive: true,
      edit_gdrive_config: true,
      create_tasks: true,
      update_tasks: true,
      delete_tasks: true,
      view_stes_specs: true,
      view_dissertation: true,
      manage_stes_dissertation: true,
      feedback_dissertation: true,
      view_wa_report: true,
      view_all_audit: true,
    }),
  },

  direktur: {
    role: 'direktur',
    label: 'Direktur PT KPG',
    tier: 1,
    description: 'Pengawasan Eksekutif Penuh, Approval FORM_PR > Rp 2,5 jt, Audit Trail global, dan review/feedback Disertasi STES.',
    is_super_admin: false,
    menus: [...ALL_MENUS],
    android_tabs: [...ALL_ANDROID_TABS],
    android_ops_subtabs: [...ALL_ANDROID_OPS_SUBTABS],
    custom_datasets: [...ALL_CUSTOM_DATASETS],
    dashboard: {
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
    capabilities: makeCapabilities({
      edit_config: true,
      edit_material_prices: true,
      view_formulasi: true,
      view_hpp_gpm: true,
      view_production: true,
      verify_production: true,
      export_production_csv: true,
      view_traceability: true,
      view_inventory: true,
      view_stock_rp: true,
      verify_stock_receipt: true,
      view_sales: true,
      view_cash_expenses: true,
      input_sales_order: true,
      input_sales_expense: true,
      edit_sales: true,
      delete_sales: true,
      manage_customers: true,
      view_pr: true,
      create_pr: true,
      approve_pr_standard: true,
      approve_pr_high: true,
      view_machines: true,
      activate_emergency_stop: true,
      release_emergency_stop: true,
      view_all_hr: true,
      manage_hr: true,
      manage_hr_tdu: true,
      view_framework: true,
      manage_framework_strategic: true,
      manage_framework_vendors: true,
      view_automations: true,
      view_ai_hub: true,
      view_gdrive: true,
      create_tasks: true,
      update_tasks: true,
      delete_tasks: true,
      view_stes_specs: true,
      view_dissertation: true,
      feedback_dissertation: true,
      view_wa_report: true,
      view_all_audit: true,
    }),
  },

  manajer_proyek: {
    role: 'manajer_proyek',
    label: 'Manajer Proyek & Formulator',
    tier: 1,
    description: 'Pengelolaan penuh teknis formulasi, produksi/QC, QMS, SDM, otomasi, konektor GDrive, AI Hub, dan Dokumen STES/Disertasi (tanpa manajemen user/role).',
    is_super_admin: false,
    menus: [...ALL_MENUS],
    android_tabs: [...ALL_ANDROID_TABS],
    android_ops_subtabs: [...ALL_ANDROID_OPS_SUBTABS],
    custom_datasets: [...ALL_CUSTOM_DATASETS],
    dashboard: {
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
    capabilities: makeCapabilities({
      edit_config: true,
      edit_material_prices: true,
      view_formulasi: true,
      view_hpp_gpm: true,
      view_production: true,
      input_production: true,
      verify_production: true,
      delete_production: true,
      manage_qc_release: true,
      input_preprocess: true,
      export_production_csv: true,
      view_traceability: true,
      view_inventory: true,
      view_stock_rp: true,
      input_stock_receipt: true,
      verify_stock_receipt: true,
      delete_stock_receipt: true,
      view_sales: true,
      view_cash_expenses: true,
      input_sales_order: true,
      input_sales_expense: true,
      edit_sales: true,
      manage_customers: true,
      view_pr: true,
      create_pr: true,
      approve_pr_standard: true,
      view_machines: true,
      operate_main_machines: true,
      manage_maintenance: true,
      input_loto_pln: true,
      activate_emergency_stop: true,
      release_emergency_stop: true,
      view_all_hr: true,
      manage_hr: true,
      manage_hr_tdu: true,
      view_framework: true,
      manage_framework_qms: true,
      manage_framework_strategic: true,
      manage_framework_vendors: true,
      view_automations: true,
      run_automations: true,
      manage_automations: true,
      view_ai_hub: true,
      use_ai_wa: true,
      commit_ai_wa: true,
      manage_dynamic_schemas: true,
      view_gdrive: true,
      sync_gdrive: true,
      edit_gdrive_config: true,
      create_tasks: true,
      update_tasks: true,
      delete_tasks: true,
      view_stes_specs: true,
      view_dissertation: true,
      manage_stes_dissertation: true,
      feedback_dissertation: true,
      view_wa_report: true,
      view_all_audit: true,
    }),
  },

  pj_pabrik: {
    role: 'pj_pabrik',
    label: 'Penanggung Jawab Pabrik (PJ)',
    tier: 2,
    description: 'Pimpinan operasional harian Nabire: produksi, QC, stok, mesin/K3 (incl. cabut E-Stop), SDM lapangan, 4W1H, AI Hub WA, sync GDrive, dan approval FORM_PR ≤ Rp 2,5 jt.',
    is_super_admin: false,
    menus: [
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
    ],
    android_tabs: ['home', 'mixing', 'production', 'stock', 'operations'],
    android_ops_subtabs: ['sales', 'pln', 'tasks'],
    custom_datasets: ['production', 'inventory', 'formulas', 'hr', 'outages', 'tasks'],
    dashboard: {
      mode_label: 'Operasional Pabrik & PJ (Nabire)',
      show_production_kpi: true,
      show_yield_kpi: true,
      show_finished_stock_kpi: true,
      show_cash_kpi: false, // Kas total & margin penuh dibatasi untuk Direktur/Keuangan/Admin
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
    capabilities: makeCapabilities({
      view_formulasi: true,
      view_hpp_gpm: false,
      view_production: true,
      input_production: true,
      verify_production: true,
      delete_production: true,
      manage_qc_release: true,
      input_preprocess: true,
      export_production_csv: true,
      view_traceability: true,
      view_inventory: true,
      view_stock_rp: false,
      input_stock_receipt: true,
      verify_stock_receipt: true,
      delete_stock_receipt: true,
      view_sales: true,
      view_cash_expenses: true,
      input_sales_order: true,
      input_sales_expense: true,
      manage_customers: true,
      view_pr: true,
      create_pr: true,
      approve_pr_standard: true, // <= Rp 2,5 jt
      approve_pr_high: false,
      view_machines: true,
      operate_main_machines: true,
      manage_maintenance: true,
      input_loto_pln: true,
      activate_emergency_stop: true,
      release_emergency_stop: true,
      view_all_hr: true,
      manage_hr: true,
      manage_hr_tdu: true,
      view_framework: true,
      manage_framework_qms: true,
      manage_framework_strategic: true,
      manage_framework_vendors: true,
      view_automations: true,
      run_automations: true,
      manage_automations: false,
      view_ai_hub: true,
      use_ai_wa: true,
      commit_ai_wa: true,
      view_gdrive: true,
      sync_gdrive: true,
      edit_gdrive_config: false,
      create_tasks: true,
      update_tasks: true,
      delete_tasks: true,
      view_stes_specs: true,       // Hanya Dokumen Teknis URS/ARS & SOP
      view_dissertation: false,    // Disertasi S3 khusus admin/direktur/manajer_proyek
      view_wa_report: true,
      view_all_audit: false,
    }),
  },

  supervisor: {
    role: 'supervisor',
    label: 'Pelaksana Lapangan Senior (Supervisor)',
    tier: 3,
    description: 'Supervisi produksi harian, verifikasi QC, Gate D1 bahan baku, mesin/PM/PLN/LOTO/ASF, AI Hub WA lapangan, TDU & Log Book tim, dan Laporan Sore WA 17:00 WIT (tanpa akses kas/HPP/GPM/otomasi/STES).',
    is_super_admin: false,
    menus: ['dashboard', 'kerangka', 'ai_wa', 'formulasi', 'produksi', 'stok', 'mesin', 'sdm', 'tugas'],
    android_tabs: ['home', 'mixing', 'production', 'stock', 'operations'],
    android_ops_subtabs: ['pln', 'tasks'],
    custom_datasets: [],
    dashboard: {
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
    capabilities: makeCapabilities({
      view_formulasi: true,
      view_hpp_gpm: false,
      view_production: true,
      input_production: true,
      verify_production: true,
      manage_qc_release: true,
      input_preprocess: true,
      export_production_csv: true,
      view_traceability: true,
      view_inventory: true,
      view_stock_rp: false,
      input_stock_receipt: true,
      verify_stock_receipt: true,
      view_pr: true,
      create_pr: true,
      view_machines: true,
      operate_main_machines: true,
      manage_maintenance: true,
      input_loto_pln: true,
      activate_emergency_stop: true,
      view_all_hr: true,
      manage_hr_tdu: true,
      view_framework: true,
      manage_framework_qms: true,
      view_ai_hub: true,
      use_ai_wa: true,
      create_tasks: true,
      update_tasks: true,
      view_wa_report: true,
    }),
  },

  keuangan: {
    role: 'keuangan',
    label: 'Pengadaan & Keuangan (PR / UM)',
    tier: 3,
    description: 'Fokus Buku Kas, Penjualan, FORM_PR & UM Closingan, harga & nilai stok bahan baku, serta vendor strategis & kalkulator landed cost.',
    is_super_admin: false,
    menus: ['dashboard', 'kerangka', 'formulasi', 'stok', 'penjualan', 'tugas'],
    android_tabs: ['home', 'stock', 'operations'],
    android_ops_subtabs: ['sales', 'tasks'],
    custom_datasets: ['inventory', 'sales', 'formulas', 'tasks'],
    dashboard: {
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
    capabilities: makeCapabilities({
      edit_material_prices: true,
      view_formulasi: true,
      view_hpp_gpm: true,
      view_inventory: true,
      view_stock_rp: true,
      input_stock_receipt: true,
      verify_stock_receipt: true,
      view_sales: true,
      view_cash_expenses: true,
      input_sales_order: true,
      input_sales_expense: true,
      edit_sales: true,
      manage_customers: true,
      view_pr: true,
      create_pr: true,
      approve_pr_standard: true,
      view_framework: true,
      manage_framework_vendors: true,
      create_tasks: true,
      update_tasks: true,
    }),
  },

  penjualan: {
    role: 'penjualan',
    label: 'Penjualan & Pemasaran',
    tier: 4,
    description: 'Fokus Order Penjualan, Sampel Marketing, CRM Pelanggan/Agen, ketersediaan stok pakan jadi FEFO, serta profil & tugas 4W1H pribadi (tanpa akses biaya kas keluar, HPP/GPM, produksi, atau SDM staf lain).',
    is_super_admin: false,
    menus: ['dashboard', 'stok', 'penjualan', 'sdm', 'tugas'],
    android_tabs: ['home', 'stock', 'operations'],
    android_ops_subtabs: ['sales', 'tasks'],
    custom_datasets: [],
    dashboard: {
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
    capabilities: makeCapabilities({
      view_inventory: true,
      view_stock_rp: false,
      view_sales: true,
      view_cash_expenses: false, // Tidak boleh lihat biaya operasional/gaji keluar
      input_sales_order: true,
      input_sales_expense: false,
      manage_customers: true,
      update_tasks: true,
    }),
  },

  operator: {
    role: 'operator',
    label: 'Operator Pabrik Bersertifikat',
    tier: 4,
    description: 'Eksekusi harian lapangan: Kalkulator Mixing (tanpa HPP/Rp), Input Log Produksi & Pra-Olah, Gate D1 bahan baku (tanpa Rp), Mesin/PLN/LOTO/ASF, profil & tugas 4W1H pribadi.',
    is_super_admin: false,
    menus: ['dashboard', 'formulasi', 'produksi', 'stok', 'mesin', 'sdm', 'tugas'],
    android_tabs: ['home', 'mixing', 'production', 'stock', 'operations'],
    android_ops_subtabs: ['pln', 'tasks'],
    custom_datasets: [],
    dashboard: {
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
    capabilities: makeCapabilities({
      view_formulasi: true,
      view_hpp_gpm: false,
      view_production: true,
      input_production: true,
      input_preprocess: true,
      view_inventory: true,
      view_stock_rp: false,
      input_stock_receipt: true,
      view_machines: true,
      operate_main_machines: true,
      manage_maintenance: true,
      input_loto_pln: true,
      activate_emergency_stop: true,
      update_tasks: true,
    }),
  },

  staf_uji_coba: {
    role: 'staf_uji_coba',
    label: 'Staf Lapangan (Masa Uji Coba)',
    tier: 5,
    description: 'Akses terbatas masa pendampingan: Dashboard ringkas output & K3, lihat takaran mixing & stok fisik (tanpa Rp/HPP), input pra-olah/jemur/kemas, lapor K3/ASF & Emergency Stop (dilarang mengoperasikan mesin utama sendirian).',
    is_super_admin: false,
    menus: ['dashboard', 'formulasi', 'produksi', 'stok', 'mesin', 'sdm', 'tugas'],
    android_tabs: ['home', 'mixing', 'production', 'stock', 'operations'],
    android_ops_subtabs: ['pln', 'tasks'],
    custom_datasets: [],
    dashboard: {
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
    capabilities: makeCapabilities({
      view_formulasi: true,
      view_hpp_gpm: false,
      view_production: true,
      input_production: false, // Dilarang input batch mesin utama sendirian
      input_preprocess: true,  // Boleh bantu penimbangan, penjemuran & kemas
      view_inventory: true,
      view_stock_rp: false,
      view_machines: true,
      operate_main_machines: false, // Dilarang ubah status / operasi mesin utama
      input_loto_pln: true,         // Boleh catat ASF & lapor insiden K3
      activate_emergency_stop: true,
    }),
  },
};

const VALID_ROLES = Object.keys(ROLE_POLICIES);

function getRolePolicy(role) {
  const clean = String(role || '').trim().toLowerCase();
  return ROLE_POLICIES[clean] || ROLE_POLICIES.staf_uji_coba;
}

function isSuperAdminRole(role) {
  return String(role || '').trim().toLowerCase() === 'admin';
}

function hasCapability(role, capability) {
  if (isSuperAdminRole(role)) return true;
  const policy = getRolePolicy(role);
  return Boolean(policy.capabilities?.[capability]);
}

function hasMenuAccess(role, menuId) {
  if (isSuperAdminRole(role)) return true;
  const policy = getRolePolicy(role);
  return policy.menus.includes(menuId);
}

function buildHumanPermissionsList(role) {
  const p = getRolePolicy(role);
  const c = p.capabilities;
  const list = [];
  if (p.is_super_admin) {
    list.push('SUPER AKSES PENUH (100% seluruh menu, data, konfigurasi & manajemen user/role)');
    return list;
  }
  list.push(`Tampilan Dashboard: ${p.dashboard.mode_label}`);
  if (c.input_production) list.push('Input Log Produksi & QC Harian');
  if (c.verify_production) list.push('Verifikasi, Edit, Rilis QC & Simpan Massal Batch Produksi');
  if (c.delete_production) list.push('Hapus Batch Produksi & Data Log');
  if (c.input_preprocess && !c.input_production) list.push('Input Pra-Olah, Penjemuran & Pengemasan (Pendampingan)');
  if (c.input_stock_receipt) list.push('Input Penerimaan Bahan Baku (Gate D1)');
  if (c.view_stock_rp) list.push('Lihat & Kelola Harga/Nilai Stok Bahan Baku (Rp)');
  if (c.input_sales_order) list.push('Catat Order Penjualan, Sampel Marketing & Pelanggan');
  if (c.input_sales_expense) list.push('Catat & Kelola Biaya Kas Keluar / Operasional');
  if (c.approve_pr_high) list.push('Approval FORM_PR Eskalasi Tertinggi (> Rp 2,5 juta)');
  else if (c.approve_pr_standard) list.push('Approval FORM_PR Operasional (≤ Rp 2,5 juta)');
  if (c.operate_main_machines) list.push('Operasi Mesin Utama, Maintenance (PM), Kalibrasi & LOTO');
  else if (c.view_machines) list.push('Pantau Status Mesin & Lapor K3/ASF (Dilarang Operasi Mesin Utama Sendiri)');
  if (c.release_emergency_stop) list.push('Aktifkan & Cabut Kunci Emergency Stop K3');
  else if (c.activate_emergency_stop) list.push('Aktifkan Emergency Stop K3 Darurat');
  if (c.manage_hr) list.push('Kelola Profil SDM, Penilaian Kompetensi & RACI');
  else if (c.manage_hr_tdu) list.push('Catat Penilaian TDU & Log Book Tim Lapangan');
  if (c.manage_automations) list.push('Kelola Penuh Otomasi Belakang Layar (Tambah/Toggle/Hapus)');
  else if (c.run_automations) list.push('Pantau & Jalankan Otomasi Belakang Layar');
  if (c.view_dissertation) list.push('Akses Dokumen STES, Spesifikasi Awal & Disertasi S3');
  else if (c.view_stes_specs) list.push('Akses Dokumen Teknis Spesifikasi Awal & SOP');
  if (c.view_wa_report) list.push('Generate & Kirim Laporan Sore WA 17:00 WIT');
  if (c.view_all_audit) list.push('Akses Penuh Log Aktivitas Seluruh User (Audit Trail Global)');
  else list.push('Lihat Log Aktivitas Pribadi & Ganti PIN Akun Sendiri');
  return list;
}

/**
 * Mask/strip sensitive financial & executive fields from /api/dashboard response per role.
 */
function filterDashboardForRole(payload, role) {
  const policy = getRolePolicy(role);
  const d = policy.dashboard;
  const out = {
    ...payload,
    rbac_dashboard: d,
    rbac_role: policy.role,
  };

  if (!d.show_cash_kpi) {
    out.sales_summary = {
      restricted: true,
      cash_balance_rp: null,
      total_revenue_rp: null,
      total_expense_rp: null,
      total_order_sak25: payload.sales_summary?.total_order_sak25 ?? 0,
      total_order_sak50: payload.sales_summary?.total_order_sak50 ?? 0,
    };
  }

  if (!d.show_stock_value_rp && out.inventory_summary) {
    out.inventory_summary = {
      ...out.inventory_summary,
      total_stock_value_rp: null,
    };
  }

  if (!d.show_target_scenarios) {
    out.capacity_scenarios = [];
    out.weekly_checkpoints = [];
  }

  if (!d.show_formula_summary) {
    out.active_formulas = {};
  } else if (!d.show_hpp_gpm && out.active_formulas) {
    const sanitized = {};
    for (const [key, f] of Object.entries(out.active_formulas)) {
      sanitized[key] = {
        ...f,
        economics: {
          restricted: true,
          hpp_bahan_kg: null,
          hpp_efektif_kg: null,
          sell_price_kg: null,
          margin_kg: null,
          gpm_pct: null,
        },
      };
    }
    out.active_formulas = sanitized;
  }

  return out;
}

/**
 * Strip unauthorized datasets and financial columns from /api/analytics/custom-datasets per role.
 */
function filterCustomDatasetsForRole(datasets, role) {
  const policy = getRolePolicy(role);
  const allowed = new Set(policy.custom_datasets || []);
  const filtered = {};

  for (const [key, rows] of Object.entries(datasets || {})) {
    if (!allowed.has(key)) continue;
    if (key === 'inventory' && !policy.capabilities.view_stock_rp) {
      filtered[key] = rows.map(({ stock_value_rp, price_per_kg, ...rest }) => rest);
    } else if (key === 'formulas' && !policy.capabilities.view_hpp_gpm) {
      filtered[key] = rows.map(
        ({ hpp_bahan_kg, hpp_efektif_kg, sell_price_kg, margin_kg, gpm_pct, ...rest }) => rest
      );
    } else {
      filtered[key] = rows;
    }
  }
  return filtered;
}

/**
 * Strip price/value columns from inventory response when role cannot see stock Rp.
 */
function filterInventoryForRole(invPayload, role) {
  if (hasCapability(role, 'view_stock_rp')) return invPayload;
  return {
    ...invPayload,
    summary: {
      ...(invPayload.summary || {}),
      total_stock_value_rp: null,
    },
    items: (invPayload.items || []).map((item) => ({
      ...item,
      price_per_kg: null,
      stock_value_rp: null,
    })),
  };
}

/**
 * Strip HPP/GPM economics from formula solver response when role cannot see HPP/GPM.
 */
function filterFormulasForRole(formulaResult, role) {
  if (hasCapability(role, 'view_hpp_gpm')) return formulaResult;
  const variants = {};
  for (const [k, v] of Object.entries(formulaResult.variants || {})) {
    variants[k] = {
      ...v,
      economics: {
        restricted: true,
        hpp_bahan_kg: null,
        hpp_efektif_kg: null,
        sell_price_kg: null,
        margin_kg: null,
        gpm_pct: null,
      },
    };
  }
  return { ...formulaResult, variants };
}

module.exports = {
  ALL_MENUS,
  ALL_ANDROID_TABS,
  ALL_ANDROID_OPS_SUBTABS,
  ALL_CUSTOM_DATASETS,
  ROLE_POLICIES,
  VALID_ROLES,
  getRolePolicy,
  isSuperAdminRole,
  hasCapability,
  hasMenuAccess,
  buildHumanPermissionsList,
  filterDashboardForRole,
  filterCustomDatasetsForRole,
  filterInventoryForRole,
  filterFormulasForRole,
};
