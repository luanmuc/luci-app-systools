'use strict';
'require view';
'require fs';
'require ui';
'require poll';

function callStatus() {
	return fs.exec('/usr/libexec/systools/homeassistant.sh', [ 'status' ]).then(function (res) {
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

	render: function (init) {
		var self = this;
		var state = init;

		var box = E('div', { 'class': 'cbi-section' });

		function run(args, okMsg) {
			return fs.exec('/usr/libexec/systools/homeassistant.sh', args).then(function (res) {
				if (res.code !== 0)
					throw new Error((res.stderr || '').trim() || _('操作失败'));
				ui.addNotification(null, E('p', {}, [ okMsg ]), 'info');
				return refresh();
			}).catch(function (e) {
				ui.addNotification(null, E('p', {}, [ e.message ]), 'danger');
			});
		}

		function draw() {
			var s = state;
			var found = (s.status && s.status !== 'not_found');
			var running = (s.running === 'yes');

			box.innerHTML = '';
			box.appendChild(E('h3', {}, [ _('容器状态') ]));

			if (!found) {
				box.appendChild(E('p', {}, [
					_('没有找到 Home Assistant 容器。先在「镜像管理」里拉取镜像，再回来启动。')
				]));
				return;
			}

			var color = running ? '#2e7d32' : '#9e9e9e';

			box.appendChild(E('table', { 'class': 'table' }, [
				E('tr', { 'class': 'tr' }, [
					E('td', { 'class': 'td', 'width': '28%' }, [ _('状态') ]),
					E('td', { 'class': 'td' }, [
						E('span', { 'style': 'color:' + color + ';font-weight:bold' }, [
							running ? _('运行中') : (s.status || '—')
						])
					])
				]),
				E('tr', { 'class': 'tr' }, [
					E('td', { 'class': 'td' }, [ _('容器 ID') ]),
					E('td', { 'class': 'td' }, [ E('code', {}, [ (s.container_id || '').slice(0, 12) ]) ])
				]),
				E('tr', { 'class': 'tr' }, [
					E('td', { 'class': 'td' }, [ _('镜像') ]),
					E('td', { 'class': 'td' }, [ s.image || '—' ])
				]),
				E('tr', { 'class': 'tr' }, [
					E('td', { 'class': 'td' }, [ _('CPU') ]),
					E('td', { 'class': 'td' }, [ s.cpu_usage || '—' ])
				]),
				E('tr', { 'class': 'tr' }, [
					E('td', { 'class': 'td' }, [ _('内存') ]),
					E('td', { 'class': 'td' }, [ s.mem_usage || '—' ])
				]),
				E('tr', { 'class': 'tr' }, [
					E('td', { 'class': 'td' }, [ _('版本') ]),
					E('td', { 'class': 'td' }, [ s.version || '—' ])
				])
			]));
		}

		function btn(label, args, style, okMsg, needConfirm) {
			return E('button', {
				'class': 'cbi-button cbi-button-' + style,
				'click': ui.createHandlerFn(self, function () {
					if (needConfirm && !confirm(needConfirm)) return;
					return run(args, okMsg);
				})
			}, [ label ]);
		}

		function refresh() {
			return callStatus().then(function (s) { state = s; draw(); });
		}

		draw();
		poll.add(refresh, 5);

		return E('div', { 'class': 'cbi-map' }, [
			E('h2', {}, [ _('Home Assistant') ]),
			E('div', { 'class': 'cbi-map-descr' }, [
				_('管理本机上的 Home Assistant 容器。状态每 5 秒自动刷新一次。')
			]),
			box,
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, [ _('操作') ]),
				E('div', { 'class': 'cbi-page-actions' }, [
					btn(_('启动'), [ 'start' ], 'apply', _('已发送启动指令')),
					' ',
					btn(_('停止'), [ 'stop' ], 'reset', _('已发送停止指令'), _('确定停止 Home Assistant？')),
					' ',
					btn(_('重启'), [ 'restart' ], 'action', _('已发送重启指令'), _('确定重启？')),
					' ',
					btn(_('备份配置'), [ 'backup' ], 'action', _('备份已开始')),
					' ',
					E('button', {
						'class': 'cbi-button cbi-button-action',
						'click': ui.createHandlerFn(self, function () {
							return fs.exec('/usr/libexec/systools/homeassistant.sh', [ 'logs', '200' ]).then(function (res) {
								ui.showModal(_('最近 200 行日志'), [
									E('pre', { 'style': 'max-height:60vh;overflow:auto;font-size:12px' },
										[ (res.stdout || '') + (res.stderr || '') ]),
									E('div', { 'class': 'right' }, [
										E('button', { 'class': 'btn', 'click': ui.hideModal }, [ _('关闭') ])
									])
								]);
							});
						})
					}, [ _('看日志') ])
				])
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
