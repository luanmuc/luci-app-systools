'use strict';
'require view';
'require form';
'require fs';
'require ui';
'require uci';

return view.extend({
	load: function () {
		return uci.load('systools');
	},

	render: function () {
		var m, s, o;

		m = new form.Map('systools', _('配置管理'),
			_('导出、导入本插件的 UCI 配置。导入会覆盖现有配置，操作前会自动备份。'));

		s = m.section(form.NamedSection, 'global', 'global', _('导出'));
		s.anonymous = true;

		o = s.option(form.Button, '_export', _('导出配置'));
		o.inputstyle = 'action';
		o.inputtitle = _('导出到 /tmp');
		o.onclick = function () {
			return fs.exec('/usr/libexec/systools/config.sh', [ 'export' ]).then(function (res) {
				if (res.code !== 0)
					throw new Error((res.stderr || '').trim() || _('导出失败'));
				var path = (res.stdout || '').trim().split(/\r?\n/).pop();
				ui.addNotification(null, E('p', {}, [
					_('已导出到 '), E('code', {}, [ path ]),
					_('，可用 scp 取走。')
				]), 'info');
			}).catch(function (e) {
				ui.addNotification(null, E('p', {}, [ e.message ]), 'danger');
			});
		};

		s = m.section(form.NamedSection, 'global', 'global', _('导入'));
		s.anonymous = true;

		o = s.option(form.Value, '_import_path', _('配置文件路径'));
		o.write = function () {};
		o.remove = function () {};
		o.placeholder = '/tmp/systools-export.txt';
		o.rmempty = true;

		o = s.option(form.Button, '_import', _('导入配置'));
		o.inputstyle = 'reset';
		o.inputtitle = _('导入');
		o.onclick = function (ev, section_id) {
			var input = document.querySelector('[name="cbid.systools.global._import_path"]');
			var path = input ? input.value.trim() : '';

			if (!path) {
				ui.addNotification(null, E('p', {}, [ _('请先填写配置文件路径') ]), 'warning');
				return;
			}

			if (!/^[A-Za-z0-9._\-\/]+$/.test(path)) {
				ui.addNotification(null, E('p', {}, [ _('路径含非法字符') ]), 'danger');
				return;
			}

			if (!confirm(_('导入会覆盖当前配置（原配置会自动备份到 /etc/systools/last-import.bak）。继续？')))
				return;

			return fs.exec('/usr/libexec/systools/config.sh', [ 'import', path ]).then(function (res) {
				if (res.code !== 0)
					throw new Error((res.stderr || '').trim() || _('导入失败：文件不存在或格式不正确'));
				ui.addNotification(null, E('p', {}, [ _('导入成功，配置已生效') ]), 'info');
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
