# Contributing to Open Brewery DB

## Welcome to the Open Brewery DB community

Thank you for contributing to Open Brewery DB! It's fellow beer lovers like you that make Open Brewery DB such a great resource. 🍻

## Why the guidelines

Following these guidelines helps to communicate that you respect the time of the developers managing and developing this open source project. In return, they should reciprocate that respect in addressing your issue, assessing changes, and helping you finalize your pull requests.

## What to contribute

Open Brewery DB is a fully transparent, open source project and we love to receive any contributions from our community — you! There are many ways to contribute, from suggesting brewery updates, writing tutorials or blog posts, improving the documentation, submitting bug reports and feature requests or writing code which can be incorporated into Open Brewery DB itself.

## Responsibilities

* Create issues for any major changes and enhancements that you wish to make. Discuss things transparently and get community feedback.
* Keep feature versions as small as possible, preferably one new feature per version.
* Be welcoming to newcomers and encourage diverse new contributors from all backgrounds. See the [Code of Conduct](CODE_OF_CONDUCT.md).

Here are a couple of helpful tutorials:

* [Make a Pull Request](http://makeapullrequest.com/)
* [First Timers Only](http://www.firsttimersonly.com/)
* [How to Contribute to an Open Source Project on GitHub](https://egghead.io/courses/how-to-contribute-to-an-open-source-project-on-github).

## Pull Request

After you've created a branch on your fork with your changes, it's time to [make a pull request][pr-link]!

Once you’ve submitted a pull request, the collaborators can review your proposed changes and decide whether or not to incorporate (pull in) your changes.

### Pull Request Pro Tips

* [Fork][fork-link] the repository and [clone][clone-link] it locally.
Connect your local repository to the original `upstream` repository by adding it as a [remote][remote-link].
Pull in changes from `upstream` often so that you stay up to date and so when you submit your pull request,
merge conflicts will be less likely. See more detailed instructions [here][syncing-link].
* Create a [branch][branch-link] for your edits.
* Contribute in the style of the project. This makes it easier for the collaborators to merge
and for others to understand and maintain in the future.
* Please try to squash all commits together before opening a pull request, but it's not currently required. If your pull request requires changes upon review, and you're already in the habit, please squash all additional commits as well. [This wiki page][squash-link] outlines the squash process.

### Open Pull Requests

Once you’ve opened a pull request, a discussion will start around your proposed changes.

Other contributors and users may chime in, but ultimately the decision is made by the collaborators.

During the discussion, you may be asked to make some changes to your pull request.

If so, add more commits to your branch and push them – they will automatically go into the existing pull request!

Opening a pull request will trigger a Github Action build to validate the CSV data. After the build completes, **please ensure that the build has passed**. If the build did not pass, please view the Github Action log and correct any errors that were found in your contribution.

### Human verification checklist

Pull requests that change brewery data get a **Human verification** comment from the workflow bot. The comment lists each brewery added, updated, or removed. As the pull request author:

1. Personally check every listed change against its source. AI can help gather information, but a human must make the final verification.
2. Add a 👍 reaction to the bot's current **Human verification** comment only after every listed change has been checked.
3. If something looks wrong, add a 👎 reaction and leave a note. A thumbs-down blocks verification even if a thumbs-up is also present.

The workflow polls open pull requests hourly and refreshes the `human-verification` status automatically. Reactions do not start Github Actions by themselves, so the update can take up to an hour (and occasionally longer when Github delays scheduled workflows). A maintainer can rerun the workflow manually for a faster refresh. The maintainer's approving pull request review is a separate requirement.

The verification comment applies to the current pull request revision and exact rows. If you push another commit or change the rows, the bot posts a new comment and you must check and react again. Reactions to older comments do not count. Pull requests that change more than 200 breweries fail verification unless the author is an explicitly allowlisted maintainer; all other oversized pull requests must be split. Allowlisted batches still require the same human verification and must fit within GitHub's comment-size limit. Pull requests that do not change brewery data pass `human-verification` automatically and do not need the reaction.

### Maintainer verification operations

To enroll or immediately refresh an existing pull request, run the **Human verification checklist** workflow manually with its pull request number, for example:

```sh
gh workflow run verification-checklist.yml -f pr_number=123
```

The manual trigger is available after the workflow exists on the default branch. Workflow writes remain dry-run-only until the repository variable `VERIFICATION_APPLY` is set to `true`. After rollout, `human-verification` should be required by branch protection or the repository ruleset in addition to the existing approving-review requirement.

Because reactions do not trigger Github Actions, adding or removing one does not update the status until the next hourly poll or manual rerun. In particular, removing a thumbs-up does not instantly revoke success, and adding a thumbs-down does not instantly block merging. Maintainers should rerun the workflow before merging if the verification state may have changed.

Thanks for being a part of this project, and we look forward to hearing from you soon! 🍻

[branch-link]: <http://guides.github.com/introduction/flow/>
[clone-link]: <https://help.github.com/articles/cloning-a-repository/>
[fork-link]: <http://guides.github.com/activities/forking/>
[oauth-link]: <https://en.wikipedia.org/wiki/OAuth>
[pr-link]: <https://help.github.com/articles/creating-a-pull-request/>
[remote-link]: <https://help.github.com/articles/configuring-a-remote-for-a-fork/>
[syncing-link]: <https://help.github.com/articles/syncing-a-fork>
[squash-link]: <https://github.com/todotxt/todo.txt-android/wiki/Squash-All-Commits-Related-to-a-Single-Issue-into-a-Single-Commit>
