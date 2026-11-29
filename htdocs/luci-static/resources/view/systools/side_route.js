'use strict';
'require view';
'require form';
'require fs';
'require ui';

function callStatus() {
	return fs.exec('/usr/libexec/systools/side_route.sh', [ 'status' ]).then(function (res) {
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
		var isSide = (st.mode === 'side_route');

		m = new form.Map('systools', _('旁路由模式'),
			_('旁路由模式下本机不再拨号，只作为网关给内网设备提供转发和附加服务。' +
			  '切换前会自动备份网络配置，出问题可以一键回滚。'));

		s = m.section(form.NamedSection, 'side_route', 'side_route', _('当前状态'));
		s.anonymous = true;

		o = s.option(form.DummyValue, '_mode', _('模式'));
		o.cfgvalue = function () {
			return isSide ? E('span', { 'style': 'color:#1565c0' }, [ _('旁路由') ]) : _('普通路由（NAT）');
		};

		o = s.option(form.DummyValue, '_lan', _('LAN IP'));
		o.cfgvalue = function () { return st.lan_ip || '—'; };

		o = s.option(form.DummyValue, '_gw', _('默认网关'));
		o.cfgvalue = function () { return st.gateway || '—'; };

		o = s.option(form.DummyValue, '_dhcp', _('LAN DHCP'));
		o.cfgvalue = function () { return st.dhcp_enabled === 'yes' ? _('开启') : _('关闭'); };

		o = s.option(form.DummyValue, '_masq', _('WAN 区域 NAT'));
		o.cfgvalue = function () { return st.masq_status === 'enabled' ? _('开启') : _('关闭'); };

		o = s.option(form.DummyValue, '_fwd', _('IPv4 转发'));
		o.cfgvalue = function () { return st.ip_forward === 'enabled' ? _('开启') : _('关闭'); };

		s = m.section(form.NamedSection, 'global', 'side_route_act', _('切换'));
		s.anonymous = true;

		o = s.option(form.Button, '_enable', _('启用旁路由'));
		o.inputstyle = 'apply';
		o.inputtitle = _('启用');
		o.onclick = function () {
			if (!confirm(_('启用后本机将关闭 WAN NAT 和 DHCP，只保留转发。确定？'))) return;
			return fs.exec('/usr/libexec/systools/side_route.sh', [ 'enable' ]).then(function (res) {
				if (res.code !== 0) throw new Error((res.stderr || '').trim() || _('启用失败'));
				ui.addNotification(null, E('p', {}, [ _('已切换为旁路由模式') ]), 'info');
				setTimeout(function () { location.reload(); }, 1500);
			}).catch(function (e) {
				ui.addNotification(null, E('p', {}, [ e.message ]), 'danger');
			});
		};

		o = s.option(form.Button, '_disable', _('恢复普通路由'));
		o.inputstyle = 'reset';
		o.inputtitle = _('恢复');
		o.onclick = function () {
			return fs.exec('/usr/libexec/systools/side_route.sh', [ 'disable' ]).then(function (res) {
				if (res.code !== 0) throw new Error((res.stderr || '').trim() || _('恢复失败'));
				ui.addNotification(null, E('p', {}, [ _('已恢复普通路由模式') ]), 'info');
				setTimeout(function () { location.reload(); }, 1500);
			}).catch(function (e) {
				ui.addNotification(null, E('p', {}, [ e.message ]), 'danger');
			});
		};

		o = s.option(form.Button, '_detect', _('探测当前网络'));
		o.inputstyle = 'action';
		o.inputtitle = _('探测');
		o.onclick = function () {
			return fs.exec('/usr/libexec/systools/side_route.sh', [ 'detect' ]).then(function (res) {
				ui.showModal(_('探测结果'), [
					E('pre', {}, [ (res.stdout || '') + (res.stderr || '') ]),
					E('div', { 'class': 'right' }, [
						E('button', { 'class': 'btn', 'click': ui.hideModal }, [ _('关闭') ])
					])
				]);
			});
		};

		return m.render();
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
