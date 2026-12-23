# 发布到 GitHub Pages

展示包已包含网站和发布工作流。以下步骤以 GitHub.com 上的公开仓库为例。

## 1. 创建仓库

登录 GitHub，创建一个空仓库，例如 `beilin-atlas`，选择 **Public**。先不要添加 README、许可证或 .gitignore，以便直接推送本地提交。复制仓库的 HTTPS 地址。 [GitHub 官方导入指南](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github)

## 2. 推送展示文件

解压展示 ZIP，在终端进入解压后的 `beilin-atlas` 目录。进入正确目录后，`ls -a` 会显示 `.github`、`dist` 和 `README.md`。将命令中的 `YOUR-USERNAME` 换成你的用户名；如果使用了其他仓库名，也对应替换。

```sh
git init -b main
git add .github dist README.md PUBLISH_GITHUB.md preview.png
git commit -m "Publish Beilin visualization"
git remote add origin https://github.com/YOUR-USERNAME/beilin-atlas.git
git push -u origin main
```

首次推送时按 GitHub 的提示登录。

## 3. 开启 Pages 并部署

1. 在仓库打开 **Settings → Pages**，将 **Source** 设为 **GitHub Actions**。
2. 打开 **Actions → Deploy Beilin to GitHub Pages**，点击 **Run workflow**，选择 `main` 后运行。
3. 等待工作流成功，在部署任务或 **Settings → Pages** 打开站点地址。示例地址为 `https://YOUR-USERNAME.github.io/beilin-atlas/`。

工作流只发布 `dist/`。推送到 `main` 时，如果改动了 `dist/` 下的文件或 `.github/workflows/pages.yml`，GitHub Actions 会自动部署。只改说明文档或测试不会触发部署。需要重新发布时仍可使用 **Run workflow**。 [GitHub Pages 官方配置说明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

发布后打开网站，确认默认地图能加载，地域比较可以切换城市和统计方式，搜索「李挺墓志」能打开详情。若网址暂时返回 404，先检查 Pages 的来源设置和最新工作流状态。
