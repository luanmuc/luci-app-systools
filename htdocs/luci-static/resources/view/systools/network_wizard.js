'use strict';
'require view';
'require form';
'require fs';
'require ui';

function callStatus() {
	return fs.exec('/usr/libexec/systools/network_wizard.sh', [ 'status' ]).then(function (res) {
		var o = {};
		(res.stdout || '').split(/\r?\n/).forEach(function (l) {
			var i = l.indexOf('=');
			if (i > 0) o[l.slice(0, i)] = l.slice(i + 1);
		});
		return o;
	});
}

return view.extend({
	load: function () { return callStatus(); },

	render: function (st) {
		var m, s, o;

		m = new form.Map('systools', _('上网设置向导'),
			_('按运营商给的方式选一种接入方式。应用后 WAN 会重启，短暂断网属于正常。'));

		s = m.section(form.NamedSection, 'network_wizard', 'network_wizard', _('当前状态'));
		s.anonymous = true;

		o = s.option(form.DummyValue, '_proto', _('WAN 协议'));
		o.cfgvalue = function () { return st.wan_proto || '—'; };

		o = s.option(form.DummyValue, '_conn', _('外网连通'));
		o.cfgvalue = function () {
			return st.connected === 'yes' ? E('span', { 'style': 'color:#2e7d32' }, [ _('已连通') ]) : _('未连通');
		};

		o = s.option(form.DummyValue, '_lan', _('LAN IP'));
		o.cfgvalue = function () { return st.lan_ip || '—'; };

		o = s.option(form.DummyValue, '_mac', _('WAN MAC'));
		o.cfgvalue = function () { return st.wan_mac || _('默认'); };

		o = s.option(form.DummyValue, '_mtu', _('WAN MTU'));
		o.cfgvalue = function () { return st.wan_mtu || _('默认'); };

		/* ---------- PPPoE ---------- */
		s = m.section(form.NamedSection, 'global', 'pppoe', _('PPPoE 拨号'));
		s.anonymous = true;

		o = s.option(form.Value, '_pppoe_user', _('宽带账号'));
		o.write = function () {};
		o.remove = function () {};
		o.rmempty = true;

		o = s.option(form.Value, '_pppoe_pass', _('宽带密码'));
		o.write = function () {};
		o.remove = function () {};
		o.password = true;
		o.rmempty = true;

		o = s.option(form.Button, '_pppoe', _('应用 PPPoE'));
		o.inputstyle = 'apply';
		o.inputtitle = _('拨号');
		o.onclick = function () {
			var u = (document.querySelector('[name="cbid.systools.global._pppoe_user"]') || {}).value || '';
			var p = (document.querySelector('[name="cbid.systools.global._pppoe_pass"]') || {}).value || '';
			if (!u) {
				ui.addNotification(null, E('p', {}, [ _('请填宽带账号') ]), 'warning');
				return;
			}
			return fs.exec('/usr/libexec/systools/network_wizard.sh',
				[ 'pppoe', u.trim(), p ]).then(function (res) {
				if (res.code !== 0) throw new Error((res.stderr || '').trim() || _('应用失败'));
				ui.addNotification(null, E('p', {}, [ _('PPPoE 已应用，正在重连') ]), 'info');
			}).catch(function (e) {
				ui.addNotification(null, E('p', {}, [ e.message ]), 'danger');
			});
		};

		/* ---------- DHCP ---------- */
		s = m.section(form.NamedSection, 'global', 'dhcp', _('DHCP 自动获取'));
		s.anonymous = true;

		o = s.option(form.Button, '_dhcp', _('切换为 DHCP'));
		o.inputstyle = 'action';
		o.inputtitle = _('应用');
		o.onclick = function () {
			return fs.exec('/usr/libexec/systools/network_wizard.sh', [ 'dhcp' ]).then(function (res) {
				if (res.code !== 0) throw new Error((res.stderr || '').trim() || _('应用失败'));
				ui.addNotification(null, E('p', {}, [ _('已切换为 DHCP，WAN 正在重新获取地址') ]), 'info');
			}).catch(function (e) {
				ui.addNotification(null, E('p', {}, [ e.message ]), 'danger');
			});
		};

		/* ---------- 静态 IP ---------- */
		s = m.section(form.NamedSection, 'global', 'static', _('静态 IP'));
		s.anonymous = true;

		o = s.option(form.Value, '_static_ip', _('IP 地址'));
		o.write = function () {};
		o.remove = function () {};
		o.datatype = 'ip4addr';
		o.rmempty = true;

		o = s.option(form.Value, '_static_gw', _('网关'));
		o.write = function () {};
		o.remove = function () {};
		o.datatype = 'ip4addr';
		o.rmempty = true;

		o = s.option(form.Value, '_static_dns', _('DNS（可空）'));
		o.write = function () {};
		o.remove = function () {};
		o.datatype = 'ip4addr';
		o.rmempty = true;

		o = s.option(form.Button, '_static', _('应用静态 IP'));
		o.inputstyle = 'apply';
		o.inputtitle = _('应用');
		o.onclick = function () {
			var ip = (document.querySelector('[name="cbid.systools.global._static_ip"]') || {}).value || '';
			var gw = (document.querySelector('[name="cbid.systools.global._static_gw"]') || {}).value || '';
			var dns = (document.querySelector('[name="cbid.systools.global._static_dns"]') || {}).value || '';
			if (!ip || !gw) {
				ui.addNotification(null, E('p', {}, [ _('IP 和网关都要填') ]), 'warning');
				return;
			}
			return fs.exec('/usr/libexec/systools/network_wizard.sh',
				[ 'static', ip.trim(), gw.trim(), '255.255.255.0', dns.trim() ]).then(function (res) {
				if (res.code !== 0) throw new Error((res.stderr || '').trim() || _('应用失败'));
				ui.addNotification(null, E('p', {}, [ _('静态 IP 已应用') ]), 'info');
			}).catch(function (e) {
				ui.addNotification(null, E('p', {}, [ e.message ]), 'danger');
			});
		};

		return m.render();
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
