---
name: Social Ops Board
description: 本地海外社媒运营总控看板，隔离窗口优先的高密度工具界面
colors:
  bg: "#e8edf1"
  surface: "#f7f9fb"
  raised: "#ffffff"
  text: "#172027"
  muted: "#4d5b66"
  accent: "#0f6f68"
  accent-soft: "#d7efec"
  danger: "#b42318"
  warn: "#9a5b12"
  info: "#1d4f91"
  dark-bg: "#101418"
  dark-surface: "#171c22"
  dark-raised: "#1d242c"
  dark-text: "#e7edf2"
  dark-accent: "#3dcdc0"
typography:
  body:
    fontFamily: "Segoe UI Variable Text, Segoe UI, PingFang SC, Microsoft YaHei UI, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  title:
    fontFamily: "Segoe UI Variable Text, Segoe UI, PingFang SC, Microsoft YaHei UI, sans-serif"
    fontSize: "20px"
    fontWeight: 650
    lineHeight: 1.3
rounded:
  sm: "9px"
  md: "12px"
  lg: "14px"
spacing:
  sm: "8px"
  md: "12px"
  lg: "16px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "#f4fffd"
    rounded: "{rounded.sm}"
    padding: "0 12px"
---

# Social Ops Board

## Overview

桌面宽屏上的本地运营看板。浅色为冷灰底加白色抬升面，深色为近黑底加一层抬升灰。主操作使用克制的青绿，阶段标签用语义色区分。

## Colors

青绿只用于主按钮、当前选中和成功状态。警告、信息和闲置阶段分别用琥珀、蓝和中性灰。正文与辅助文字保持可读对比，不使用装饰性渐变字。

## Typography

全站一套系统无衬线。标题 20px / 16px，正文 14px，计数使用 tabular-nums。

## Layout

顶栏之下是平台 Tab。进入某个平台后，头部左侧是名称、固定宽度的状态胶囊和账号。点胶囊只弹出约 148px 宽的阶段菜单，不撑开头部。中间是今日计数与对应打卡，右侧是进入和编辑，风控规则单独占一行。随后是安全传链桥，以及草稿、问题和文案日志三个页内板块。

## Elevation & Depth

容器使用细描边加分层阴影，不靠粗边框分区。传链桥是唯一带青绿底色的焦点带。

## Shapes

外层 14px，卡片 12px，控件 9px。阶段标签用胶囊形。

## Components

按钮、输入框、对话框和 Toast 共用同一套圆角与焦点环。图标为 1.7px 描边 SVG。空状态包含图标徽章、说明和可执行动作。

## Do's and Don'ts

- 外部页面只通过后端唤起隔离窗口，页面上不放可点击外链。
- 主按钮文案直接说明动作结果。
- 不在编辑器里拦截字数。
