# 八字 OCR 功能说明

八字 OCR 已集成到主 Web UI(不再需要独立的 8090 服务),访问路径:`http://localhost:8080/ocr`。

## 配置

设置环境变量(放在项目根目录 `.env` 中):

- `SILICONFLOW_API_KEY`(必填)— SiliconFlow API 密钥
- `SILICONFLOW_API_BASE`(可选,默认 `https://api.siliconflow.cn/v1`)

## 数据目录

- 源数据:`data/bili/json/*.json`(B 站爬虫输出,只读)
- OCR 增强结果:`data_enriched/bili/json/*.json`(原始文件不变,OCR 结果写入记录 `bazi_ocr` 字段)
- 任务持久化:`data_enriched/bili/ocr_jobs.json`(进程重启后可查看/恢复任务)

## 功能

- **文件管理**:查看各文件的 OCR 覆盖统计(有图/已做/缺失)、Reset OCR(带备份)、归档 enriched 文件
- **单图 OCR**:对单条记录运行 OCR,四柱+性别字段可手动编辑,支持手动保存
- **批量 OCR**:并发/RPM 限制/Max Items/仅处理缺失等参数,支持暂停/恢复/停止、实时进度、失败重试、失败项导出(JSON/CSV)
- **任务详情**:`/ocr/job?job_id=...` 查看任务进度、时间线、选项和最近错误

## 模型

默认模型 `Qwen/Qwen3-VL-32B-Instruct`,UI 中可切换(如 `zai-org/GLM-4.6V`)。

## OCR 策略

- 自动裁剪图片上半部分后再识别,降低噪点干扰
- 识别失败时使用本地正则兜底解析(从 OCR 文本提取年/月/日/时柱与性别)
- 支持断点续跑:以 "Only Missing" 模式重跑任务即可跳过已完成记录

## 备份脚本

`scripts/backup_ocr.bat` / `backup_ocr.sh` 备份 `data_enriched` 数据;`scripts/auto_backup_loop.sh` 提供定时循环备份。
