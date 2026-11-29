'use strict';
'require view';
'require fs';
'require ui';

return view.extend({
	load: function () {
		/* 只读 /etc/openwrt_release。ACL 只给 /usr/libexec/systools/* 授了 exec，
		 * 读那边的脚本会被拒，这里本来也用不到。 */
		return L.resolveDefault(fs.read('/etc/openwrt_release'), '');
	},

	render: function (data) {
		var release = {};
		(data || '').split(/\r?\n/).forEach(function (line) {
			var m = line.match(/^([A-Z_]+)='?([^']*)'?$/);
			if (m) release[m[1]] = m[2];
		});

		function row(k, v) {
			return E('tr', { 'class': 'tr' }, [
				E('td', { 'class': 'td left', 'width': '33%' }, [ k ]),
				E('td', { 'class': 'td left' }, [ v || '—' ])
			]);
		}

		return E('div', { 'class': 'cbi-map' }, [
			E('h2', {}, [ _('System Tools') ]),
			E('div', { 'class': 'cbi-section' }, [
				E('table', { 'class': 'table' }, [
					row(_('版本'), '2.0.0'),
					row(_('架构'), 'LuCI JS 视图 + shell 后端'),
					row(_('发行版'), (release.DISTRIB_ID || '') + ' ' + (release.DISTRIB_RELEASE || '')),
					row(_('内核'), release.DISTRIB_TARGET || ''),
					row(_('项目地址'), E('a', {
						'href': 'https://github.com/luanmuc/luci-app-systools',
						'target': '_blank',
						'rel': 'noopener'
					}, [ 'github.com/luanmuc/luci-app-systools' ]))
				])
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, [ _('说明') ]),
				E('p', {}, [
					_('本插件的后端是一组放在 /usr/libexec/systools/ 下的 shell 脚本，' +
					  '可以直接在终端执行，例如 lan_ip.sh status、ipv6.sh status。' +
					  '前端只负责收集参数和展示结果，不参与实际配置写入。')
				]),
				E('p', {}, [
					_('从 2.0 起不再依赖 luci-compat，旧版 Lua 页面（luasrc）已移除。')
				])
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
