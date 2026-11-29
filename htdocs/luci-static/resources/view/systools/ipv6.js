'use strict';
'require view';
'require form';
'require fs';
'require ui';

function callStatus() {
	return fs.exec('/usr/libexec/systools/ipv6.sh', [ 'status' ]).then(function (res) {
		var o = {};
		(res.stdout || '').split(/\r?\n/).forEach(function (l) {
			var i = l.indexOf('=');
			if (i > 0) o[l.slice(0, i)] = l.slice(i + 1);
		});
		return o;
	});
}

var MODE_LABEL = {
	native: _('原生 DHCPv6'),
	'6to4': _('6to4 隧道'),
	'6in4': _('6in4 隧道（HE / hurricane electric）'),
	relay: _('中继模式'),
	disabled: _('已禁用')
};

return view.extend({
	load: function () { return callStatus(); },

	render: function (st) {
		var m, s, o;

		m = new form.Map('systools', _('IPv6 一键设置'),
			_('选一种接入方式应用即可。隧道方式需要先把服务商给的参数填进去。'));

		s = m.section(form.NamedSection, 'ipv6', 'ipv6', _('当前状态'));
		s.anonymous = true;

		o = s.option(form.DummyValue, '_mode', _('模式'));
		o.cfgvalue = function () { return MODE_LABEL[st.mode] || st.mode || '—'; };

		o = s.option(form.DummyValue, '_conn', _('IPv6 连通'));
		o.cfgvalue = function () {
			return st.connected === 'yes' ? E('span', { 'style': 'color:#2e7d32' }, [ _('已连通') ]) : _('未连通');
		};

		o = s.option(form.DummyValue, '_wan_ip', _('WAN IPv6'));
		o.cfgvalue = function () { return st.wan_ip || '—'; };

		o = s.option(form.DummyValue, '_prefix', _('LAN 前缀（ULA）'));
		o.cfgvalue = function () { return st.lan_prefix || '—'; };

		function applyBtn(section, label, args, confirmText) {
			var o2 = section.option(form.Button, '_btn_' + args[0], label);
			o2.inputstyle = 'apply';
			o2.inputtitle = _('应用');
			o2.onclick = function () {
				if (confirmText && !confirm(confirmText)) return;
				return fs.exec('/usr/libexec/systools/ipv6.sh', args).then(function (res) {
					if (res.code !== 0) throw new Error((res.stderr || '').trim() || _('应用失败'));
					ui.addNotification(null, E('p', {}, [ _('已应用，正在重启 WAN6') ]), 'info');
				}).catch(function (e) {
					ui.addNotification(null, E('p', {}, [ e.message ]), 'danger');
				});
			};
		}

		s = m.section(form.NamedSection, 'global', 'native', _('原生'));
		s.anonymous = true;
		s.description = _('运营商直接下发 IPv6 前缀时用这个。');
		applyBtn(s, _('启用原生 DHCPv6'), [ 'native' ]);

		s = m.section(form.NamedSection, 'global', 'relay', _('中继'));
		s.anonymous = true;
		s.description = _('上级路由已经下发 IPv6、本机只想透传时用。');
		applyBtn(s, _('启用中继'), [ 'relay' ]);

		s = m.section(form.NamedSection, 'global', '6in4', _('6in4 隧道'));
		s.anonymous = true;

		o = s.option(form.Value, '_peer', _('隧道服务器'));
		o.write = function () {};
		o.remove = function () {};
		o.datatype = 'ip4addr';
		o.rmempty = true;

		o = s.option(form.Value, '_ip6', _('本端 IPv6'));
		o.write = function () {};
		o.remove = function () {};
		o.rmempty = true;

		o = s.option(form.Value, '_prefix', _('路由前缀'));
		o.write = function () {};
		o.remove = function () {};
		o.rmempty = true;

		o = s.option(form.Value, '_tid', _('Tunnel ID'));
		o.write = function () {};
		o.remove = function () {};
		o.rmempty = true;

		o = s.option(form.Value, '_user', _('用户名'));
		o.write = function () {};
		o.remove = function () {};
		o.rmempty = true;

		o = s.option(form.Value, '_pass', _('密码 / 密钥'));
		o.write = function () {};
		o.remove = function () {};
		o.password = true;
		o.rmempty = true;

		o = s.option(form.Button, '_apply_6in4', _('应用 6in4'));
		o.inputstyle = 'apply';
		o.inputtitle = _('应用');
		o.onclick = function () {
			function v(n) {
				var el = document.querySelector('[name="cbid.systools.global.' + n + '"]');
				return el ? el.value.trim() : '';
			}
			var peer = v('_peer');
			if (!peer) {
				ui.addNotification(null, E('p', {}, [ _('隧道服务器地址必填') ]), 'warning');
				return;
			}
			/* 脚本按位置取参数：6in4 <peer> [ip6] [prefix] [id] [user] [pass]
			 * 中间空着的也要占位，不能跳过，否则后面的值会顶到前面去。 */
			var args = [ '6in4', peer ];
			[ '_ip6', '_prefix', '_tid', '_user', '_pass' ].forEach(function (n) {
				args.push(v(n));
			});
			return fs.exec('/usr/libexec/systools/ipv6.sh', args).then(function (res) {
				if (res.code !== 0) throw new Error((res.stderr || '').trim() || _('应用失败'));
				ui.addNotification(null, E('p', {}, [ _('6in4 已应用') ]), 'info');
			}).catch(function (e) {
				ui.addNotification(null, E('p', {}, [ e.message ]), 'danger');
			});
		};

		s = m.section(form.NamedSection, 'global', '6to4', _('6to4'));
		s.anonymous = true;
		s.description = _('需要公网 IPv4。大多数家宽已经是 NAT 后面，用不了这个。');
		applyBtn(s, _('启用 6to4'), [ '6to4' ]);

		s = m.section(form.NamedSection, 'global', 'disable', _('禁用'));
		s.anonymous = true;
		applyBtn(s, _('禁用 IPv6'), [ 'disabled' ]);

		return m.render();
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
