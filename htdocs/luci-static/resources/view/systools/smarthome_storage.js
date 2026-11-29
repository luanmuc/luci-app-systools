'use strict';
'require view';
'require fs';
'require ui';

function callStatus() {
	return fs.exec('/usr/libexec/systools/smarthome_storage.sh', [ 'status' ]).then(function (res) {
		var o = {};
		(res.stdout || '').split(/\r?\n/).forEach(function (l) {
			var i = l.indexOf('=');
			if (i > 0) o[l.slice(0, i)] = l.slice(i + 1);
		});
		return o;
	});
}

function callMounts() {
	return fs.exec('/usr/libexec/systools/smarthome_storage.sh', [ 'mounts' ]).then(function (res) {
		return (res.stdout || '').split(/\r?\n/).filter(Boolean);
	});
}

return view.extend({
	load: function () { return Promise.all([ callStatus(), callMounts() ]); },

	render: function (data) {
		var self = this;
		var st = data[0] || {};
		var mounts = data[1] || [];
		var low = (st.low_space_warning === 'yes');

		var pct = parseInt(st.use_pct || '0', 10) || 0;
		var barColor = pct > 90 ? '#c62828' : (pct > 75 ? '#e65100' : '#2e7d32');

		var mountRows = mounts.map(function (line) {
			return E('tr', { 'class': 'tr' }, [
				E('td', { 'class': 'td' }, [ E('code', {}, [ line ]) ])
			]);
		});

		return E('div', { 'class': 'cbi-map' }, [
			E('h2', {}, [ _('Docker 存储设置') ]),
			E('div', { 'class': 'cbi-map-descr' }, [
				_('Docker 的数据目录默认在 /opt/docker（随系统盘）。装 Home Assistant 这类容器时建议迁到 U 盘。')
			]),

			low ? E('div', { 'style': 'border:1px solid #c62828;border-radius:6px;padding:10px;margin-bottom:12px;color:#c62828' }, [
				E('strong', {}, [ _('磁盘快满了') ]),
				' ',
				_('剩余空间低于 10%，继续拉取镜像可能失败。')
			]) : '',

			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, [ _('当前数据目录') ]),
				E('p', {}, [ E('code', {}, [ st.data_root || '—' ]) ]),
				E('div', { 'style': 'margin:8px 0' }, [
					E('div', { 'style': 'background:#e0e0e0;border-radius:4px;height:14px;overflow:hidden' }, [
						E('div', { 'style': 'width:' + pct + '%;height:100%;background:' + barColor }, [])
					])
				]),
				E('p', {}, [
					_('已用 '), E('strong', {}, [ st.used || '—' ]),
					' / ', st.total || '—',
					'（' + (st.use_pct || '—') + '），剩余 ', st.avail || '—'
				])
			]),

			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, [ _('迁移到其他位置') ]),
				E('div', { 'class': 'cbi-value' }, [
					E('label', { 'class': 'cbi-value-title' }, [ _('新目录') ]),
					E('div', { 'class': 'cbi-value-field' }, [
						E('input', {
							'class': 'cbi-input-text',
							'id': 'new_data_root',
							'placeholder': '/mnt/sda1/docker'
						})
					])
				]),
				E('p', { 'class': 'cbi-value-description' }, [
					_('会先停 Docker，把现有数据整个复制过去，改 daemon.json 后再启动。' +
					  '数据量大时耗时较长，期间不要断电。')
				]),
				E('div', { 'class': 'cbi-page-actions' }, [
					E('button', {
						'class': 'cbi-button cbi-button-apply',
						'click': ui.createHandlerFn(self, function () {
							var el = document.getElementById('new_data_root');
							var path = el ? el.value.trim() : '';
							if (!path || path.charAt(0) !== '/') {
								ui.addNotification(null, E('p', {}, [ _('请填写绝对路径') ]), 'warning');
								return;
							}
							if (!confirm(_('将把 Docker 数据迁移到 ') + path + _('，期间 Docker 会停止。继续？')))
								return;
							return fs.exec('/usr/libexec/systools/smarthome_storage.sh', [ 'migrate', path ])
								.then(function (res) {
									if (res.code !== 0)
										throw new Error((res.stderr || '').trim() || _('迁移失败'));
									ui.showModal(_('迁移结果'), [
										E('pre', { 'style': 'max-height:60vh;overflow:auto;font-size:12px' }, [ res.stdout || '' ]),
										E('div', { 'class': 'right' }, [
											E('button', { 'class': 'btn', 'click': function () { ui.hideModal(); location.reload(); } }, [ _('关闭') ])
										])
									]);
								}).catch(function (e) {
									ui.addNotification(null, E('p', {}, [ e.message ]), 'danger');
								});
						})
					}, [ _('开始迁移') ])
				])
			]),

			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, [ _('已挂载的存储') ]),
				E('table', { 'class': 'table' }, [
					mountRows.length ? mountRows : E('tr', { 'class': 'tr' }, [
						E('td', { 'class': 'td' }, [ _('没有检测到外接存储') ])
					])
				])
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
