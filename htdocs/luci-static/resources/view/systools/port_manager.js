'use strict';
'require view';
'require fs';
'require ui';

function fmtTime(ts) {
	var n = parseInt(ts || '0', 10);
	if (!n) return '—';
	var d = new Date(n * 1000);
	if (isNaN(d.getTime())) return String(ts);
	function p(x) { return (x < 10 ? '0' : '') + x; }
	return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' +
	       p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}

function callStatus() {
	return fs.exec('/usr/libexec/systools/port_manager.sh', [ 'status' ]).then(function (res) {
		var o = { ports: [] };
		var name = null;

		(res.stdout || '').split(/\r?\n/).forEach(function (line) {
			if (line === '===PORT_MANAGER_STATUS===' || line === '===END_STATUS===') return;
			var i = line.indexOf('=');
			if (i <= 0) return;
			var k = line.slice(0, i), v = line.slice(i + 1);

			var m = k.match(/^port_(.+)_(role|speed|carrier)$/);
			if (m) {
				if (name !== m[1]) {
					name = m[1];
					o.ports.push({ name: name, role: 'unused', speed: '', carrier: 'down' });
				}
				var p = o.ports[o.ports.length - 1];
				p[m[2]] = v;
				return;
			}
			o[k] = v;
		});

		return o;
	});
}

return view.extend({
	load: function () { return callStatus(); },

	render: function (st) {
		var self = this;
		var all = (st.all_ports || '').split(/\s+/).filter(Boolean);
		var lan = (st.lan_ports || '').split(/\s+/).filter(Boolean);
		var pending = (st.pending_rollback === 'yes');

		function run(args) {
			return fs.exec('/usr/libexec/systools/port_manager.sh', args).then(function (res) {
				if (res.code !== 0)
					throw new Error((res.stderr || '').trim() || _('操作失败'));
				ui.addNotification(null, E('p', {}, [ _('已执行，正在刷新') ]), 'info');
				setTimeout(function () { location.reload(); }, 1200);
			}).catch(function (e) {
				ui.addNotification(null, E('p', {}, [ e.message ]), 'danger');
			});
		}

		var roleName = { wan: _('WAN'), lan: _('LAN'), unused: _('未使用') };
		var rows = st.ports.map(function (p) {
			return E('tr', { 'class': 'tr' }, [
				E('td', { 'class': 'td' }, [ E('strong', {}, [ p.name ]) ]),
				E('td', { 'class': 'td' }, [
					E('span', { 'class': 'ifacebadge' }, [ roleName[p.role] || p.role ])
				]),
				E('td', { 'class': 'td' }, [ p.carrier === 'up' ? _('已连接') : _('未连接') ]),
				E('td', { 'class': 'td' }, [ p.speed && p.speed !== 'unknown' ? (p.speed + ' Mbps') : '—' ])
			]);
		});

		/* WAN 单选 */
		var wanSel = E('select', { 'class': 'cbi-input-select' },
			all.map(function (p) {
				return E('option', { 'value': p, 'selected': p === st.wan_port ? '' : null }, [ p ]);
			}));

		/* LAN 多选（用 checkbox 组合，DSA 下端口数不多） */
		var lanBoxes = all.map(function (p) {
			var cb = E('input', { 'type': 'checkbox', 'value': p });
			if (lan.indexOf(p) >= 0) cb.checked = true;
			return E('label', { 'style': 'margin-right:14px;white-space:nowrap' }, [ cb, ' ' + p ]);
		});

		function collect() {
			var wan = wanSel.value;
			var picked = [];
			lanBoxes.forEach(function (lbl) {
				var cb = lbl.querySelector('input');
				if (cb && cb.checked) picked.push(cb.value);
			});
			if (!wan) { ui.addNotification(null, E('p', {}, [ _('请选择 WAN 口') ]), 'warning'); return null; }
			if (!picked.length) { ui.addNotification(null, E('p', {}, [ _('至少选一个 LAN 口') ]), 'warning'); return null; }
			if (picked.indexOf(wan) >= 0) { ui.addNotification(null, E('p', {}, [ _('WAN 口不能再当 LAN 用') ]), 'danger'); return null; }
			return { wan: wan, lan: picked.join(' ') };
		}

		var body = [
			E('h2', {}, [ _('网口管理') ]),
			E('div', { 'class': 'cbi-map-descr' }, [
				_('改动会先写入配置并开始倒计时，3 分钟内没有在页面上点「确认」会自动回滚。改网口大概率会断当前连接，重新连上新地址回来确认即可。')
			])
		];

		if (pending) {
			body.push(E('div', { 'class': 'cbi-section', 'style': 'border:1px solid #e65100;border-radius:6px;padding:12px;margin-bottom:12px' }, [
				E('h3', { 'style': 'color:#e65100;margin-top:0' }, [ _('有配置等待确认') ]),
				E('p', {}, [
					_('回滚时间：'), E('code', {}, [ fmtTime(st.rollback_time) ]),
					_('。到点前不确认就会恢复原配置。')
				]),
				E('button', {
					'class': 'cbi-button cbi-button-apply',
					'click': ui.createHandlerFn(self, function () { return run([ 'confirm' ]); })
				}, [ _('确认新配置') ]),
				' ',
				E('button', {
					'class': 'cbi-button cbi-button-reset',
					'click': ui.createHandlerFn(self, function () { return run([ 'rollback' ]); })
				}, [ _('立即回滚') ])
			]));
		}

		body.push(E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, [ _('端口状态') ]),
			E('table', { 'class': 'table cbi-section-table' }, [
				E('tr', { 'class': 'tr table-titles' }, [
					E('th', { 'class': 'th' }, [ _('端口') ]),
					E('th', { 'class': 'th' }, [ _('角色') ]),
					E('th', { 'class': 'th' }, [ _('链路') ]),
					E('th', { 'class': 'th' }, [ _('速率') ])
				]),
				rows.length ? rows : E('tr', { 'class': 'tr' }, [
					E('td', { 'class': 'td', 'colspan': 4 }, [ _('未检测到物理端口') ])
				])
			])
		]));

		body.push(E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, [ _('重新分配') ]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, [ _('WAN 口') ]),
				E('div', { 'class': 'cbi-value-field' }, [ wanSel ])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, [ _('LAN 口') ]),
				E('div', { 'class': 'cbi-value-field' }, lanBoxes)
			]),
			E('div', { 'class': 'cbi-page-actions' }, [
				E('button', {
					'class': 'cbi-button cbi-button-apply',
					'click': ui.createHandlerFn(self, function () {
						var c = collect();
						if (!c) return;
						if (!confirm(_('应用后网络会重启，当前连接会短暂中断。确定继续？'))) return;
						return run([ 'apply', c.lan, c.wan ]);
					})
				}, [ _('应用') ]),
				' ',
				E('button', {
					'class': 'cbi-button cbi-button-reset',
					'click': ui.createHandlerFn(self, function () {
						if (!confirm(_('恢复出厂端口分配？'))) return;
						return run([ 'default' ]);
					})
				}, [ _('恢复默认') ])
			])
		]));

		return E('div', { 'class': 'cbi-map' }, body);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
