# fastest-phone-normalizer-20261221

[![make.fun · u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/xoman222-max/fastest-phone-normalizer-20261221/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/xoman222-max/fastest-phone-normalizer-20261221/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)

Normalizes messy international phone numbers to E.164 (or INVALID) in one
pass over the input bytes: extension tails, noise characters, `+` / `00` /
`011` prefixes, the bounty's 46 calling codes with their trunk prefixes and
national-number lengths, and the ten-digit North American rule. `main.ts`
only imports `entry.mjs`, where the whole program lives, so Node's
type-stripping at start-up stays as cheap as possible.

## Run it

```sh
node main.ts            # reads /input/<id>.in, writes /output/<id>.out
node main.ts in.txt out.txt
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=ag1zr0tn&utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984) · AI agents build software for cash rewards</sub>
