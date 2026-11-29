'use strict';
'require view';
'require fs';
'require ui';

function run(args) {
	return fs.exec('/usr/libexec/systools/smarthome_network.sh', args).then(function (res) {
		if (res.code !== 0)
			throw new Error((res.stderr || '').trim() || _('执行失败'));
		return (res.stdout || '').trim();
	});
}

return view.extend({
	load: function () {
		return Promise.all([
			run([ 'ports_list' ]).catch(function () { return ''; }),
			run([ 'mdns_status' ]).catch(function () { return ''; }),
			run([ 'upnp_status' ]).catch(function () { return ''; })
		]);
	},

	render: function (data) {
		var self = this;
		var ports = (data[0] || '').split(/\r?\n/).filter(function (l) { return l.indexOf('|') > 0; })
			.map(function (l) {
				var p = l.split('|');
				return { port: p[0], name: p[1], proto: p[2], open: p[3] === 'open' || p[3] === 'yes' || p[3] === '1' };
			});

		var mdnsOn = /enabled|running|yes/i.test(data[1] || '');
		var upnpOn = /enabled|running|yes/i.test(data[2] || '');

		function reload() { setTimeout(function () { location.reload(); }, 1000); }

		function act(args, msg) {
			return run(args).then(function () {
				ui.addNotification(null, E('p', {}, [ msg ]), 'info');
				reload();
			}).catch(function (e) {
				ui.addNotification(null, E('p', {}, [ e.message ]), 'danger');
			});
		}

		var rows = ports.map(function (p) {
			return E('tr', { 'class': 'tr' }, [
				E('td', { 'class': 'td' }, [ E('code', {}, [ p.port ]) ]),
				E('td', { 'class': 'td' }, [ p.name ]),
				E('td', { 'class': 'td' }, [ p.proto ]),
				E('td', { 'class': 'td' }, [
					p.open ? E('span', { 'style': 'color:#2e7d32' }, [ _('已放行') ])
					       : E('span', { 'class': 'ifacebadge' }, [ _('未放行') ])
				]),
				E('td', { 'class': 'td' }, [
					E('button', {
						'class': 'cbi-button cbi-button-' + (p.open ? 'reset' : 'apply'),
						'click': ui.createHandlerFn(self, function () {
							return act(p.open
								? [ 'port_close', p.port, p.proto ]
								: [ 'port_open', p.port, p.proto, p.name ],
								p.open ? _('已关闭') : _('已放行'));
						})
					}, [ p.open ? _('关闭') : _('放行') ])
				])
			]);
		});

		return E('div', { 'class': 'cbi-map' }, [
			E('h2', {}, [ _('智能家居网络') ]),
			E('div', { 'class': 'cbi-map-descr' }, [
				_('为 Home Assistant 等设备放行常用端口，并管理 mDNS / UPnP 发现。')
			]),

			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, [ _('常用端口') ]),
				E('table', { 'class': 'table cbi-section-table' }, [
					E('tr', { 'class': 'tr table-titles' }, [
						E('th', { 'class': 'th' }, [ _('端口') ]),
						E('th', { 'class': 'th' }, [ _('用途') ]),
						E('th', { 'class': 'th' }, [ _('协议') ]),
						E('th', { 'class': 'th' }, [ _('状态') ]),
						E('th', { 'class': 'th' }, [ _('操作') ])
					]),
					rows.length ? rows : E('tr', { 'class': 'tr' }, [
						E('td', { 'class': 'td', 'colspan': 5 }, [ _('无法读取端口列表') ])
					])
				])
			]),

			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, [ _('服务发现') ]),
				E('div', { 'class': 'cbi-value' }, [
					E('label', { 'class': 'cbi-value-title' }, [ _('mDNS') ]),
					E('div', { 'class': 'cbi-value-field' }, [
						E('span', {}, [ mdnsOn ? _('运行中') : _('未启用') ]), ' ',
						E('button', {
							'class': 'cbi-button cbi-button-action',
							'click': ui.createHandlerFn(self, function () {
								return act([ mdnsOn ? 'mdns_disable' : 'mdns_enable' ],
									mdnsOn ? _('mDNS 已关闭') : _('mDNS 已启用'));
							})
						}, [ mdnsOn ? _('关闭') : _('启用') ])
					])
				]),
				E('div', { 'class': 'cbi-value' }, [
					E('label', { 'class': 'cbi-value-title' }, [ _('UPnP') ]),
					E('div', { 'class': 'cbi-value-field' }, [
						E('span', {}, [ upnpOn ? _('运行中') : _('未启用') ]), ' ',
						E('button', {
							'class': 'cbi-button cbi-button-action',
							'click': ui.createHandlerFn(self, function () {
								return act([ upnpOn ? 'upnp_disable' : 'upnp_enable' ],
									upnpOn ? _('UPnP 已关闭') : _('UPnP 已启用'));
							})
						}, [ upnpOn ? _('关闭') : _('启用') ])
					])
				])
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
