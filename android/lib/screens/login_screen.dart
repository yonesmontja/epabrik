import 'package:material_ui/material_ui.dart';
import '../services/marten_store.dart';
import '../theme.dart';

class LoginScreen extends StatefulWidget {
  final MartenStore store;

  const LoginScreen({super.key, required this.store});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  String? _selectedUsername;
  final TextEditingController _pinCtrl = TextEditingController();
  late final TextEditingController _serverCtrl;
  bool _obscurePin = true;
  bool _showServerSettings = false;
  bool _submitting = false;
  bool _refreshingUsers = false;
  String? _errorMsg;

  @override
  void initState() {
    super.initState();
    _serverCtrl = TextEditingController(text: widget.store.serverUrl);
    widget.store.fetchAvailableUsers();
  }

  @override
  void dispose() {
    _pinCtrl.dispose();
    _serverCtrl.dispose();
    super.dispose();
  }

  Future<void> _handleRefreshUsers() async {
    setState(() {
      _refreshingUsers = true;
      _errorMsg = null;
    });
    await widget.store.fetchAvailableUsers(customServerUrl: _serverCtrl.text);
    if (!mounted) return;
    setState(() => _refreshingUsers = false);
  }

  Future<void> _handleLogin() async {
    if (_submitting) return;
    final username = _selectedUsername ?? '';
    final pin = _pinCtrl.text.trim();
    if (username.isEmpty) {
      setState(() => _errorMsg = 'Silakan pilih akun Anda terlebih dahulu (mis. Theo, Gabriel, Pit, dll.).');
      return;
    }
    if (pin.isEmpty) {
      setState(() => _errorMsg = 'Masukkan PIN akses akun Anda.');
      return;
    }

    setState(() {
      _submitting = true;
      _errorMsg = null;
    });

    final err = await widget.store.login(
      username: username,
      pin: pin,
      customServerUrl: _serverCtrl.text.trim(),
    );

    if (!mounted) return;
    setState(() {
      _submitting = false;
      _errorMsg = err;
    });
  }

  @override
  Widget build(BuildContext context) {
    final users = widget.store.availableUsers;
    final hasValidSelected = _selectedUsername != null &&
        users.any((u) => u.username == _selectedUsername);
    final selectedValue = hasValidSelected ? _selectedUsername : null;
    KpgUserAccount? pickedAccount;
    if (selectedValue != null) {
      for (final u in users) {
        if (u.username == selectedValue) {
          pickedAccount = u;
          break;
        }
      }
    }

    return Container(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            Color(0xFF0E2B20),
            Color(0xFF143C2D),
            Color(0xFF1D523E),
          ],
        ),
      ),
      child: Scaffold(
        backgroundColor: Colors.transparent,
        body: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 420),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // Brand header
                    Column(
                      children: [
                        Container(
                          width: 78,
                          height: 78,
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(22),
                            boxShadow: [
                              BoxShadow(
                                color: Colors.black.withValues(alpha: 0.25),
                                blurRadius: 18,
                                offset: const Offset(0, 8),
                              ),
                            ],
                          ),
                          padding: const EdgeInsets.all(5),
                          child: ClipRRect(
                            borderRadius: BorderRadius.circular(17),
                            child: Image.asset(
                              'assets/images/marten_logo.jpg',
                              fit: BoxFit.cover,
                              errorBuilder: (_, _, _) => const Icon(
                                Icons.factory_rounded,
                                size: 42,
                                color: MartenTheme.forest,
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(height: 14),
                        const Text(
                          'ePabrik MARTEN',
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 24,
                            fontWeight: FontWeight.w900,
                            letterSpacing: 0.2,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'PT Kampung Papua Global · Wonorejo, Nabire',
                          style: TextStyle(
                            color: Colors.white.withValues(alpha: 0.8),
                            fontSize: 12.5,
                            fontWeight: FontWeight.w500,
                          ),
                          textAlign: TextAlign.center,
                        ),
                      ],
                    ),
                    const SizedBox(height: 22),

                    // Login card
                    Container(
                      padding: const EdgeInsets.all(20),
                      decoration: BoxDecoration(
                        color: MartenTheme.surface,
                        borderRadius: BorderRadius.circular(22),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withValues(alpha: 0.22),
                            blurRadius: 24,
                            offset: const Offset(0, 12),
                          ),
                        ],
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          const Text(
                            'Masuk ke Akun Anda',
                            style: TextStyle(
                              fontSize: 17,
                              fontWeight: FontWeight.w800,
                              color: MartenTheme.ink,
                            ),
                          ),
                          const SizedBox(height: 4),
                          const Text(
                            'Pilih nama akun Anda sendiri agar semua log produksi, QC & aktivitas tercatat atas nama yang benar.',
                            style: TextStyle(
                              fontSize: 12,
                              color: MartenTheme.inkMuted,
                              height: 1.4,
                            ),
                          ),
                          const SizedBox(height: 16),

                          // User Picker Dropdown
                          DropdownButtonFormField<String>(
                            key: const ValueKey('login_user_dropdown'),
                            initialValue: selectedValue,
                            isExpanded: true,
                            decoration: const InputDecoration(
                              labelText: 'Pilih Akun Pengguna KPG',
                              prefixIcon: Icon(Icons.person_outline_rounded, color: MartenTheme.forest),
                            ),
                            hint: const Text('Pilih akun Anda (Theo, Gabriel, Pit, ...)'),
                            items: users
                                .map(
                                  (u) => DropdownMenuItem<String>(
                                    value: u.username,
                                    child: Text(
                                      '${u.fullName} — ${u.title}',
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
                                    ),
                                  ),
                                )
                                .toList(),
                            onChanged: (v) {
                              setState(() {
                                _selectedUsername = v;
                                _errorMsg = null;
                              });
                            },
                          ),

                          if (pickedAccount != null) ...[
                            const SizedBox(height: 8),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 8),
                              decoration: BoxDecoration(
                                color: MartenTheme.forest.withValues(alpha: 0.07),
                                borderRadius: BorderRadius.circular(10),
                                border: Border.all(color: MartenTheme.forest.withValues(alpha: 0.16)),
                              ),
                              child: Row(
                                children: [
                                  const Icon(Icons.badge_outlined, size: 16, color: MartenTheme.forest),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Text(
                                      'Login sebagai ${pickedAccount.fullName} (@${pickedAccount.username}) · ${pickedAccount.role}',
                                      style: const TextStyle(
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w600,
                                        color: MartenTheme.forest,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],

                          const SizedBox(height: 12),

                          // PIN Input
                          TextField(
                            key: const ValueKey('login_pin_field'),
                            controller: _pinCtrl,
                            obscureText: _obscurePin,
                            keyboardType: TextInputType.number,
                            textInputAction: TextInputAction.done,
                            onSubmitted: (_) => _handleLogin(),
                            decoration: InputDecoration(
                              labelText: 'PIN Akses (4–8 digit)',
                              hintText: 'Masukkan PIN akun (default awal: 1234)',
                              prefixIcon: const Icon(Icons.lock_outline_rounded, color: MartenTheme.forest),
                              suffixIcon: IconButton(
                                tooltip: _obscurePin ? 'Tampilkan PIN' : 'Sembunyikan PIN',
                                icon: Icon(_obscurePin ? Icons.visibility_outlined : Icons.visibility_off_outlined),
                                onPressed: () => setState(() => _obscurePin = !_obscurePin),
                              ),
                            ),
                          ),

                          if (_errorMsg != null) ...[
                            const SizedBox(height: 12),
                            Container(
                              padding: const EdgeInsets.all(11),
                              decoration: BoxDecoration(
                                color: MartenTheme.dangerBg,
                                borderRadius: BorderRadius.circular(11),
                                border: Border.all(color: MartenTheme.danger.withValues(alpha: 0.35)),
                              ),
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  const Icon(Icons.error_outline_rounded, size: 17, color: MartenTheme.danger),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Text(
                                      _errorMsg!,
                                      style: const TextStyle(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w600,
                                        color: MartenTheme.danger,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],

                          const SizedBox(height: 16),

                          // Submit Button
                          FilledButton.icon(
                            key: const ValueKey('login_submit_button'),
                            style: FilledButton.styleFrom(
                              backgroundColor: MartenTheme.forest,
                              padding: const EdgeInsets.symmetric(vertical: 14),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(13)),
                            ),
                            onPressed: _submitting ? null : _handleLogin,
                            icon: _submitting
                                ? const SizedBox(
                                    width: 17,
                                    height: 17,
                                    child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                                  )
                                : const Icon(Icons.login_rounded, size: 19),
                            label: Text(
                              _submitting ? 'Memverifikasi Akun...' : 'Masuk ke ePabrik',
                              style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800),
                            ),
                          ),

                          const SizedBox(height: 10),

                          // Collapsible Server Settings
                          InkWell(
                            borderRadius: BorderRadius.circular(10),
                            onTap: () => setState(() => _showServerSettings = !_showServerSettings),
                            child: Padding(
                              padding: const EdgeInsets.symmetric(vertical: 6),
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  const Icon(Icons.dns_outlined, size: 15, color: MartenTheme.inkMuted),
                                  const SizedBox(width: 6),
                                  const Text(
                                    'Pengaturan Alamat Server',
                                    style: TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                      color: MartenTheme.inkMuted,
                                    ),
                                  ),
                                  const SizedBox(width: 4),
                                  Icon(
                                    _showServerSettings ? Icons.expand_less_rounded : Icons.expand_more_rounded,
                                    size: 18,
                                    color: MartenTheme.inkMuted,
                                  ),
                                ],
                              ),
                            ),
                          ),

                          if (_showServerSettings) ...[
                            const SizedBox(height: 8),
                            TextField(
                              controller: _serverCtrl,
                              decoration: const InputDecoration(
                                labelText: 'Alamat Server API',
                                hintText: 'https://kpg.saprapor.com',
                              ),
                            ),
                            const SizedBox(height: 8),
                            OutlinedButton.icon(
                              onPressed: _refreshingUsers ? null : _handleRefreshUsers,
                              icon: _refreshingUsers
                                  ? const SizedBox(
                                      width: 14,
                                      height: 14,
                                      child: CircularProgressIndicator(strokeWidth: 2),
                                    )
                                  : const Icon(Icons.refresh_rounded, size: 16),
                              label: const Text('Muat Ulang Daftar Akun dari Server', style: TextStyle(fontSize: 12)),
                            ),
                          ],
                        ],
                      ),
                    ),

                    const SizedBox(height: 14),
                    Text(
                      'v1.9.0 · RBAC 9 Role · Login online & mode offline lapangan Nabire',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: Colors.white.withValues(alpha: 0.68),
                        fontSize: 11.5,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
