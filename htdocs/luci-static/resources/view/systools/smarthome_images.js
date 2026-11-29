'use strict';
'require view';
'require fs';
'require ui';

function exec(args) {
	return fs.exec('/usr/libexec/systools/smarthome_images.sh', args).then(function (res) {
		if (res.code !== 0)
			throw new Error((res.stderr || '').trim() || _('命令执行失败'));
		return (res.stdout || '').trim();
	});
}

function listImages() {
	return exec([ 'list' ]).then(function (out) {
		return out.split(/\r?\n/).filter(function (l) { return l.indexOf('|') > 0; })
			.map(function (l) {
				var p = l.split('|');
				return { repo: p[0], tag: p[1], id: p[2], size: p[3], created: p[4] };
			});
	});
}

function loadStats() {
	return exec([ 'stats' ]).then(function (out) {
		var o = {};
		out.split(/\r?\n/).forEach(function (l) {
			var i = l.indexOf('=');
			if (i > 0) o[l.slice(0, i)] = l.slice(i + 1);
		});
		return o;
	});
}

return view.extend({
	load: function () {
		return Promise.all([ listImages(), loadStats() ]);
	},

	render: function (data) {
		var self = this;
		var images = data[0] || [];
		var stats = data[1] || {};

		function reload(delay) {
			setTimeout(function () { location.reload(); }, delay || 1200);
		}

		function act(args, okMsg) {
			return exec(args).then(function () {
				ui.addNotification(null, E('p', {}, [ okMsg ]), 'info');
				reload();
			}).catch(function (e) {
				ui.addNotification(null, E('p', {}, [ e.message ]), 'danger');
			});
		}

		/* ---------- 拉取 ---------- */
		var quick = E('select', { 'class': 'cbi-input-select' }, [
			E('option', { 'value': '' }, [ _('— 选择常用镜像 —') ]),
			E('option', { 'value': 'homeassistant/home-assistant:stable' }, [ 'Home Assistant (stable)' ]),
			E('option', { 'value': 'eclipse-mosquitto:latest' }, [ 'Mosquitto MQTT' ]),
			E('option', { 'value': 'koenkk/zigbee2mqtt:latest' }, [ 'Zigbee2MQTT' ]),
			E('option', { 'value': 'nodered/node-red:latest' }, [ 'Node-RED' ]),
			E('option', { 'value': 'esphome/esphome:latest' }, [ 'ESPHome' ])
		]);

		var custom = E('input', { 'class': 'cbi-input-text', 'placeholder': 'homeassistant/home-assistant:stable' });

		var mirror = E('select', { 'class': 'cbi-input-select' }, [
			E('option', { 'value': 'aliyun' }, [ _('阿里云加速') ]),
			E('option', { 'value': 'official' }, [ _('官方源（可能被墙）') ]),
			E('option', { 'value': 'netease' }, [ _('网易') ]),
			E('option', { 'value': 'ustc' }, [ _('中科大') ]),
			E('option', { 'value': 'custom' }, [ _('自定义') ])
		]);

		var customMirror = E('input', { 'class': 'cbi-input-text', 'placeholder': 'https://your-mirror.example.com' });

		/* ---------- 列表 ---------- */
		var rows = images.map(function (img) {
			return E('tr', { 'class': 'tr' }, [
				E('td', { 'class': 'td' }, [ E('strong', {}, [ img.repo ]) ]),
				E('td', { 'class': 'td' }, [ img.tag ]),
				E('td', { 'class': 'td' }, [ E('code', {}, [ (img.id || '').slice(0, 12) ]) ]),
				E('td', { 'class': 'td' }, [ img.size ]),
				E('td', { 'class': 'td' }, [ img.created ]),
				E('td', { 'class': 'td' }, [
					E('button', {
						'class': 'cbi-button cbi-button-reset',
						'click': ui.createHandlerFn(self, function () {
							if (!confirm(_('删除镜像 ') + img.repo + ':' + img.tag + ' ?')) return;
							return act([ 'remove', img.id ], _('已开始删除'));
						})
					}, [ _('删除') ])
				])
			]);
		});

		return E('div', { 'class': 'cbi-map' }, [
			E('h2', {}, [ _('Docker 镜像管理') ]),

			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, [ _('概览') ]),
				E('p', {}, [
					_('镜像数：'), E('strong', {}, [ stats.total_count || '0' ]),
					'　', _('总大小：'), E('strong', {}, [ stats.total_size || '—' ])
				])
			]),

			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, [ _('拉取镜像') ]),
				E('div', { 'class': 'cbi-value' }, [
					E('label', { 'class': 'cbi-value-title' }, [ _('常用') ]),
					E('div', { 'class': 'cbi-value-field' }, [ quick ])
				]),
				E('div', { 'class': 'cbi-value' }, [
					E('label', { 'class': 'cbi-value-title' }, [ _('或自定义') ]),
					E('div', { 'class': 'cbi-value-field' }, [ custom ])
				]),
				E('div', { 'class': 'cbi-value' }, [
					E('label', { 'class': 'cbi-value-title' }, [ _('加速源') ]),
					E('div', { 'class': 'cbi-value-field' }, [ mirror, ' ', customMirror ])
				]),
				E('div', { 'class': 'cbi-page-actions' }, [
					E('button', {
						'class': 'cbi-button cbi-button-apply',
						'click': ui.createHandlerFn(self, function () {
							var name = custom.value.trim() || quick.value;
							if (!name) {
								ui.addNotification(null, E('p', {}, [ _('请选择或填写镜像名') ]), 'warning');
								return;
							}
							return exec([ 'pull', name, mirror.value, customMirror.value.trim() ])
								.then(function () {
									ui.addNotification(null, E('p', {}, [
										_('已开始拉取 '), E('code', {}, [ name ]),
										_('，大镜像需要几分钟，稍后刷新查看。')
									]), 'info');
								}).catch(function (e) {
									ui.addNotification(null, E('p', {}, [ e.message ]), 'danger');
								});
						})
					}, [ _('开始拉取') ]),
					' ',
					E('button', {
						'class': 'cbi-button cbi-button-reset',
						'click': ui.createHandlerFn(self, function () {
							if (!confirm(_('清理所有未被容器使用的镜像？'))) return;
							return act([ 'prune' ], _('清理已开始'));
						})
					}, [ _('清理悬空镜像') ])
				])
			]),

			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, [ _('已下载镜像') ]),
				E('table', { 'class': 'table cbi-section-table' }, [
					E('tr', { 'class': 'tr table-titles' }, [
						E('th', { 'class': 'th' }, [ _('仓库') ]),
						E('th', { 'class': 'th' }, [ _('标签') ]),
						E('th', { 'class': 'th' }, [ _('ID') ]),
						E('th', { 'class': 'th' }, [ _('大小') ]),
						E('th', { 'class': 'th' }, [ _('创建') ]),
						E('th', { 'class': 'th' }, [ _('操作') ])
					]),
					rows.length ? rows : E('tr', { 'class': 'tr' }, [
						E('td', { 'class': 'td', 'colspan': 6 }, [ _('暂无镜像') ])
					])
				])
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
