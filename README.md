# n8n-nodes-gitdebt

[n8n](https://n8n.io) community nodes for [gitdebt](https://gitdebt.com): the star history and health of any public GitHub repository. No account, no key, no credential.

- **gitdebt** reads a repository or a leaderboard. An AI agent can use it as a tool.
- **gitdebt Trigger** starts a workflow when a repository passes a star milestone or has a strong day.

## Install

In n8n, open **Settings > Community nodes > Install** and enter `n8n-nodes-gitdebt`. The [n8n guide](https://docs.n8n.io/integrations/community-nodes/installation/) has more ways.

n8n 3 installs a node that n8n has not verified yet only when the environment variable `N8N_UNVERIFIED_PACKAGES_ENABLED=true` is set.

Tested with n8n 1.123 and 3.7.

![An n8n workflow with every operation of the gitdebt node, the gitdebt Trigger, and an AI agent with gitdebt as its tool.](https://raw.githubusercontent.com/zhom/n8n-nodes-gitdebt/main/store/images/workflow.png)

## gitdebt node

| Resource | Operation | Result |
| --- | --- | --- |
| Repository | Get Health | Stars, commits of the last 90 days, contributors, last commit day |
| Repository | Get Star History | One item for each day: `date`, `stars`, `gained` |
| Repository | Get Report | The whole report as Markdown, for an AI model or a message |
| Repository | Find by Package | The GitHub repository of an npm, PyPI, Cargo, Go, Maven, NuGet or RubyGems package |
| Leaderboard | Get Many | The repositories with the most stars, or the most stars gained in 1, 7, 30 or 365 days |

Write a repository as `owner/repo` or as its GitHub address. The first time somebody asks for a repository, gitdebt reads it, and the node waits for up to 90 seconds.

## gitdebt Trigger node

| Event | Starts the workflow |
| --- | --- |
| Star Milestone | The stars pass the next step, for example 1,100 for a step of 100. Each milestone starts it once, also when stars are lost and come back |
| Strong Day | One day gained at least your number of stars. A day is checked one day after its end, when its count is complete |

The trigger polls. Once an hour is enough, because the star counts change within a few hours.

### Example: post a milestone to Slack

1. **gitdebt Trigger**, Event *Star Milestone*, Every *1000*
2. **Slack**, Send a Message: `{{ $json.repo }} has {{ $json.milestone }} stars! {{ $json.url }}`

## Data

The nodes send the name of the repository or package to `api.gitdebt.com` and nothing else. [Privacy](https://gitdebt.com/privacy)

## Star History

<a href="https://gitdebt.com/zhom/n8n-nodes-gitdebt?ref=readme">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.gitdebt.com/api/repos/zhom/n8n-nodes-gitdebt/chart.svg?theme=dark&animate=1" />
    <img alt="Cumulative GitHub stars for zhom/n8n-nodes-gitdebt over time" src="https://api.gitdebt.com/api/repos/zhom/n8n-nodes-gitdebt/chart.svg?theme=light&animate=1" />
  </picture>
</a>

## Contributors

<a href="https://gitdebt.com/zhom/n8n-nodes-gitdebt?ref=readme">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.gitdebt.com/api/repos/zhom/n8n-nodes-gitdebt/stats/contributors.svg?theme=dark&animate=1" />
    <img alt="Everyone who has landed commits in zhom/n8n-nodes-gitdebt, ranked by commit count" src="https://api.gitdebt.com/api/repos/zhom/n8n-nodes-gitdebt/stats/contributors.svg?theme=light&animate=1" />
  </picture>
</a>

## License

[MIT](LICENSE)
