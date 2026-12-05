#!/bin/sh
# 系统工具 - 配置导出 / 导入
# 单独一个脚本，是为了让 LuCI 的 ACL 只授权 /usr/libexec/systools/* 下的程序，
# 不用把 /bin/sh 的 exec 权限开放给插件。

. /usr/libexec/systools/systools-common.sh

EXPORT_DIR="/etc/systools/export"
TMP_DIR="/tmp"
KEEP_BACKUP="/etc/systools/last-import.bak"

usage() {
    echo "用法: $0 {export [文件]} | {import <文件>} | {show <文件>}"
    exit 1
}

do_export() {
    local out="${1:-$EXPORT_DIR/systools-export-$(date +%Y%m%d-%H%M%S).txt}"

    case "$out" in
        *..*) log_error "导出路径不能包含 .."; return 1 ;;
        "$EXPORT_DIR"/*|"$TMP_DIR"/*) ;;
        *) log_error "导出路径必须在 $EXPORT_DIR 或 $TMP_DIR 下"; return 1 ;;
    esac

    mkdir -p "$(dirname "$out")" || return 1

    if uci export systools > "$out" 2>/dev/null && [ -s "$out" ]; then
        log_info "已导出到 $out"
        echo "$out"
        return 0
    fi

    rm -f "$out"
    log_error "导出失败"
    return 1
}

# 导入前先确认文件确实是一份 uci 导出，避免把别的东西灌进 /etc/config/systools
validate_config_file() {
    local src="$1"

    [ -s "$src" ] || { log_error "文件为空: $src"; return 1; }

    # 至少要有 config 段，且不能是二进制
    if ! grep -q '^config ' "$src"; then
        log_error "不是有效的 UCI 配置：找不到 config 段"
        return 1
    fi
    if LC_ALL=C grep -q '[^[:print:][:space:]]' "$src" 2>/dev/null; then
        log_error "文件包含二进制内容，拒绝导入"
        return 1
    fi
    return 0
}

do_import() {
    local src="$1"

    [ -n "$src" ] || { log_error "请指定配置文件"; return 1; }
    [ -f "$src" ] || { log_error "文件不存在: $src"; return 1; }

    validate_config_file "$src" || return 1

    mkdir -p "$(dirname "$KEEP_BACKUP")" 2>/dev/null
    uci export systools > "$KEEP_BACKUP" 2>/dev/null

    if uci import systools < "$src" && uci commit systools; then
        log_info "导入成功，原配置已备份到 $KEEP_BACKUP"
        return 0
    fi

    log_error "导入失败，正在回滚"
    if [ -f "$KEEP_BACKUP" ]; then
        uci import systools < "$KEEP_BACKUP" && uci commit systools
    fi
    return 1
}

# 把导出文件内容打到 stdout，供界面直接展示/复制
do_show() {
    local src="$1"
    [ -n "$src" ] || { log_error "请指定文件"; return 1; }
    [ -f "$src" ] || { log_error "文件不存在: $src"; return 1; }

    case "$src" in
        *..*) log_error "路径不能包含 .."; return 1 ;;
        "$EXPORT_DIR"/*|"$TMP_DIR"/*) ;;
        *) log_error "只能读取 $EXPORT_DIR 或 $TMP_DIR 下的文件"; return 1 ;;
    esac

    cat "$src"
}

case "$1" in
    export) do_export "$2" ;;
    import) do_import "$2" ;;
    show)   do_show "$2" ;;
    *)      usage ;;
esac

exit $?
