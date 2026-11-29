'use strict';
'require view';
'require fs';
'require ui';

/* device_manager.sh list 每行输出：ip|mac|display_name|iface|static
 * 静态绑定那个字段是「是 / 否」。 */
function callList() {
	return fs.exec('/usr/libexec/systools/device_manager.sh', [ 'list' ]).then(function (res) {
		return (res.stdout || '').split(/\r?\n/).filter(function (l) {
			return l.indexOf('|') > 0;
		}).map(function (line) {
			var p = line.split('|');
			return {
				ip: p[0] || '',
				mac: p[1] || '',
				name: p[2] || '',
				iface: p[3] || '',
				static: p[4] === '是'
			};
		});
	});
}

return view.extend({
	load: function () {
		return callList();
	},

	render: function (devices) {
		var self = this;

		var rows = devices.map(function (d) {
			return E('tr', { 'class': 'tr' }, [
				E('td', { 'class': 'td' }, [ d.ip ]),
				E('td', { 'class': 'td' }, [ E('code', {}, [ d.mac ]) ]),
				E('td', { 'class': 'td' }, [
					E('span', {}, [ d.name ]),
					' ',
					E('button', {
						'class': 'cbi-button cbi-button-edit',
						'click': ui.createHandlerFn(self, function () {
							var v = prompt(_('设备备注名（留空则清除）'), d.name);
							if (v === null) return;
							return fs.exec('/usr/libexec/systools/device_manager.sh',
								[ 'set-nickname', d.mac, v.trim() ]).then(function () {
								return fs.exec('/usr/libexec/systools/device_manager.sh', [ 'apply' ]);
							}).then(function () {
								location.reload();
							});
						})
					}, [ _('改名') ])
				]),
				E('td', { 'class': 'td' }, [ d.iface ]),
				E('td', { 'class': 'td' }, [
					d.static ? E('span', { 'style': 'color:#2e7d32' }, [ _('已绑定') ])
					         : E('span', { 'class': 'ifacebadge' }, [ _('动态') ])
				]),
				E('td', { 'class': 'td' }, [
					E('button', {
						'class': 'cbi-button ' + (d.static ? 'cbi-button-reset' : 'cbi-button-apply'),
						'click': ui.createHandlerFn(self, function () {
							if (d.static) {
								return fs.exec('/usr/libexec/systools/device_manager.sh',
									[ 'set-static', d.mac, d.ip, '0' ]).then(function () {
									return fs.exec('/usr/libexec/systools/device_manager.sh', [ 'apply' ]);
								}).then(function () { location.reload(); });
							}
							return fs.exec('/usr/libexec/systools/device_manager.sh',
								[ 'set-static', d.mac, d.ip, '1' ]).then(function () {
								return fs.exec('/usr/libexec/systools/device_manager.sh', [ 'apply' ]);
							}).then(function () { location.reload(); });
						})
					}, [ d.static ? _('取消绑定') : _('绑定此 IP') ])
				])
			]);
		});

		return E('div', { 'class': 'cbi-map' }, [
			E('h2', {}, [ _('设备管理') ]),
			E('div', { 'class': 'cbi-map-descr' }, [
				_('列表来自 ARP 邻居表和 DHCP 租约。绑定静态 IP 会写入 dhcp 的 host 条目，设备下次续租时生效。')
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('table', { 'class': 'table cbi-section-table' }, [
					E('tr', { 'class': 'tr table-titles' }, [
						E('th', { 'class': 'th' }, [ _('IP') ]),
						E('th', { 'class': 'th' }, [ _('MAC') ]),
						E('th', { 'class': 'th' }, [ _('名称') ]),
						E('th', { 'class': 'th' }, [ _('接口') ]),
						E('th', { 'class': 'th' }, [ _('绑定') ]),
						E('th', { 'class': 'th' }, [ _('操作') ])
					]),
					rows.length ? rows : E('tr', { 'class': 'tr' }, [
						E('td', { 'class': 'td', 'colspan': 6 }, [ _('暂无在线设备') ])
					])
				])
			]),
			E('div', { 'class': 'cbi-page-actions' }, [
				E('button', {
					'class': 'cbi-button cbi-button-action',
					'click': ui.createHandlerFn(self, function () { location.reload(); })
				}, [ _('刷新') ])
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
