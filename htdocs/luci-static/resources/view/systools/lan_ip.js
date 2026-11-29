'use strict';
'require view';
'require form';
'require fs';
'require ui';
'require uci';

var callStatus = function () {
	return fs.exec('/usr/libexec/systools/lan_ip.sh', [ 'status' ]).then(function (res) {
		var out = {};
		(res.stdout || '').split(/\r?\n/).forEach(function (line) {
			var i = line.indexOf('=');
			if (i > 0) out[line.slice(0, i)] = line.slice(i + 1);
		});
		return out;
	});
};

return view.extend({
	load: function () {
		return Promise.all([ uci.load('network'), callStatus() ]);
	},

	render: function (data) {
		var status = data[1] || {};
		var m, s, o;

		m = new form.Map('systools', _('LAN IP 设置'),
			_('修改路由器自身的 LAN 地址。改完会立即生效，当前页面会断开，需要用新地址重新打开。'));

		s = m.section(form.NamedSection, 'lan_ip', 'lan_ip', _('当前状态'));
		s.anonymous = true;

		o = s.option(form.DummyValue, '_cur_ip', _('当前 LAN IP'));
		o.cfgvalue = function () { return status.ipaddr || '—'; };

		o = s.option(form.DummyValue, '_cur_mask', _('子网掩码'));
		o.cfgvalue = function () { return status.netmask || status.mask || '—'; };


		s = m.section(form.NamedSection, 'global', 'lan_ip_apply', _('修改'));
		s.anonymous = true;

		o = s.option(form.Value, '_new_ip', _('新的 LAN IP'));
		o.write = function () {};
		o.remove = function () {};
		o.datatype = 'ip4addr';
		o.placeholder = '192.168.1.1';
		o.rmempty = false;

		o = s.option(form.Value, '_new_mask', _('子网掩码'));
		o.write = function () {};
		o.remove = function () {};
		o.datatype = 'ip4addr';
		o.placeholder = '255.255.255.0';
		o.rmempty = true;

		o = s.option(form.Button, '_apply', _('应用'));
		o.inputstyle = 'apply';
		o.inputtitle = _('应用并重启网络');
		o.onclick = function () {
			var ipEl = document.querySelector('[name="cbid.systools.global._new_ip"]');
			var maskEl = document.querySelector('[name="cbid.systools.global._new_mask"]');
			var ip = ipEl ? ipEl.value.trim() : '';
			var mask = maskEl ? maskEl.value.trim() : '';

			if (!ip) {
				ui.addNotification(null, E('p', {}, [ _('请填写新的 LAN IP') ]), 'warning');
				return;
			}

			if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(ip)) {
				ui.addNotification(null, E('p', {}, [ _('IP 格式不正确') ]), 'danger');
				return;
			}
			if (mask && !/^(\d{1,3}\.){3}\d{1,3}$/.test(mask)) {
				ui.addNotification(null, E('p', {}, [ _('子网掩码格式不正确') ]), 'danger');
				return;
			}

			if (!confirm(_('改完当前连接会断开，需要用新地址重新登录。确定继续？')))
				return;

			var args = [ 'apply', ip ];
			if (mask) args.push(mask);

			return fs.exec('/usr/libexec/systools/lan_ip.sh', args).then(function (res) {
				if (res.code !== 0)
					throw new Error((res.stderr || '').trim() || _('应用失败'));
				ui.addNotification(null, E('p', {}, [
					_('已改为 '), E('code', {}, [ ip ]), _('，正在重启网络…')
				]), 'info');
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
