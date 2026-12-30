# Contributing

For a large change, open an issue first. A bug in the charts or the data belongs in [zhom/gitdebt](https://github.com/zhom/gitdebt/issues).

Run the checks before you open a pull request:

```bash
npm ci
npm run lint
npm test
npm run build
sh test/run.sh latest
```

- Each statement about a repository is neutral or positive. Leave out a fact that can only read badly for a repository.
- Tick the box for the [Contributor License Agreement](CONTRIBUTOR_LICENSE_AGREEMENT.md) in the pull request.

Report a vulnerability in private, with a [security advisory](https://github.com/zhom/n8n-nodes-gitdebt/security/advisories/new) or to contact@gitdebt.com.
