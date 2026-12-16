# di-craft comparative benchmarks

This workspace compares `di-craft` with six TypeScript dependency-injection
subjects:

- InversifyJS
- Awilix in PROXY and CLASSIC modes
- TSyringe
- TypeDI
- Typed Inject

The methodology and runner structure are adapted from the MIT-licensed
[InferDI benchmark suite](https://github.com/inferdi/inferdi/tree/main/benchmarks).
The implementation uses Bun for tests, orchestration, and every isolated subject
process. Like the InferDI reference, this directory is intentionally separate
from the root workspace and owns its comparison dependencies in
`benchmarks/bun.lock`.

## Run locally

From the repository root:

```bash
bun run benchmarks:install
bun run benchmarks:precondition
bun run benchmarks:quick
```

Quick mode builds the production package, validates every adapter, runs one
short round, and writes `results/quick-<timestamp>.json`. Quick results are for
local iteration and must not be used for public claims.

Run a publishable balanced block with:

```bash
bun run benchmarks:public
```

The public pipeline uses the frozen benchmark lockfile, the production ESM
package, 14 balanced rounds, and one fresh Bun process per subject. It records
runtime, hardware, dependency, Git, and dispersion metadata with the raw timings.

Render a result without changing files:

```bash
bun run benchmarks:report -- results/public-<timestamp>.json
```

After reviewing a public result, update the internal report in this README:

```bash
bun run benchmarks:report -- results/public-<timestamp>.json --write
```

Regenerate the interactive SVG chart on the documentation performance page
(written to `docs/src/assets/performance-chart.svg`):

```bash
bun run benchmarks:chart -- results/public-<timestamp>.json
```

Lower values are better. Ratios describe DI operations in these synthetic
scenarios, not whole-application speedups.

<!-- benchmark-report:start -->
## Generated benchmark results

Production artifact result from `results/public-2026-12-16T14-15-02-509Z.json`.

Commit: `16e2601ee7effaa2d396b290e076141c5cdd9a80`\
Environment: Bun 1.4.2, darwin 25.4.0, arm64, Apple M5 Pro\
Rounds: 14; central value: median; dispersion: MAD. Lower is better.

### Hot singleton resolve

| Subject        | Median ns/op | MAD ns/op | Relative | Rank |
| -------------- | -----------: | --------: | -------: | ---: |
| di-craft       |        4.188 |     0.021 |    1.00× |    1 |
| InversifyJS    |       10.271 |     0.105 |    2.45× |    4 |
| Awilix PROXY   |        9.729 |     0.083 |    2.32× |    3 |
| Awilix CLASSIC |        9.521 |     0.250 |    2.27× |    2 |
| TSyringe       |       24.730 |     0.229 |    5.91× |    7 |
| TypeDI         |       16.479 |     0.292 |    3.94× |    5 |
| Typed Inject   |       24.042 |     0.000 |    5.74× |    6 |

### Transient resolve

| Subject        | Median ns/op | MAD ns/op | Relative | Rank |
| -------------- | -----------: | --------: | -------: | ---: |
| di-craft       |       32.832 |     0.166 |    1.06× |    2 |
| InversifyJS    |       31.084 |     0.500 |    1.00× |    1 |
| Awilix PROXY   |       37.000 |     0.416 |    1.19× |    3 |
| Awilix CLASSIC |       45.082 |     0.336 |    1.45× |    4 |
| TSyringe       |       93.168 |     3.752 |    3.00× |    6 |
| TypeDI         |       144.87 |     2.418 |    4.66× |    7 |
| Typed Inject   |       54.250 |     0.584 |    1.75× |    5 |

### Deep graph (10 levels)

| Subject        | Median ns/op | MAD ns/op | Relative | Rank |
| -------------- | -----------: | --------: | -------: | ---: |
| di-craft       |       186.87 |    10.210 |    1.34× |    2 |
| InversifyJS    |       139.79 |     1.670 |    1.00× |    1 |
| Awilix PROXY   |       205.21 |     3.120 |    1.47× |    3 |
| Awilix CLASSIC |       571.25 |    14.580 |    4.09× |    6 |
| TSyringe       |       473.33 |    10.835 |    3.39× |    5 |
| TypeDI         |       1202.5 |    12.290 |    8.60× |    7 |
| Typed Inject   |       301.25 |     8.023 |    2.15× |    4 |

### Wide graph (4 dependencies)

| Subject        | Median ns/op | MAD ns/op | Relative | Rank |
| -------------- | -----------: | --------: | -------: | ---: |
| di-craft       |       51.832 |     0.414 |    1.00× |    1 |
| InversifyJS    |       55.250 |     0.418 |    1.07× |    2 |
| Awilix PROXY   |       70.334 |     0.586 |    1.36× |    4 |
| Awilix CLASSIC |       95.416 |     2.000 |    1.84× |    5 |
| TSyringe       |       122.08 |     3.334 |    2.36× |    6 |
| TypeDI         |       210.92 |     2.750 |    4.07× |    7 |
| Typed Inject   |       62.500 |     0.334 |    1.21× |    3 |

### Wide graph (10 dependencies)

| Subject        | Median ns/op | MAD ns/op | Relative | Rank |
| -------------- | -----------: | --------: | -------: | ---: |
| di-craft       |       126.66 |     1.665 |    1.20× |    3 |
| InversifyJS    |       125.00 |     0.625 |    1.18× |    2 |
| Awilix PROXY   |       150.21 |     1.665 |    1.42× |    4 |
| Awilix CLASSIC |       182.71 |     5.000 |    1.73× |    5 |
| TSyringe       |       242.29 |     2.085 |    2.29× |    6 |
| TypeDI         |       527.50 |     9.790 |    4.99× |    7 |
| Typed Inject   |       105.62 |     1.045 |    1.00× |    1 |

### Registration

| Subject        | Median ns/op | MAD ns/op | Relative | Rank |
| -------------- | -----------: | --------: | -------: | ---: |
| di-craft       |       733.35 |    16.700 |    1.60× |    3 |
| InversifyJS    |       7891.7 |    43.750 |   17.22× |    4 |
| Awilix PROXY   |      13802.1 |    107.30 |   30.12× |    5 |
| Awilix CLASSIC |      17990.6 |    332.30 |   39.26× |    6 |
| TSyringe       |       497.95 |    20.850 |    1.09× |    2 |
| TypeDI         |          N/A |       N/A |      N/A |  N/A |
| Typed Inject   |       458.30 |    10.450 |    1.00× |    1 |

### First resolve

| Subject        | Median ns/op | MAD ns/op | Relative | Rank |
| -------------- | -----------: | --------: | -------: | ---: |
| di-craft       |       171.25 |     2.705 |    1.00× |    1 |
| InversifyJS    |       1754.2 |    82.500 |   10.24× |    7 |
| Awilix PROXY   |       791.04 |    11.463 |    4.62× |    4 |
| Awilix CLASSIC |       1305.3 |    202.09 |    7.62× |    6 |
| TSyringe       |       313.54 |     4.790 |    1.83× |    3 |
| TypeDI         |       1167.7 |    21.250 |    6.82× |    5 |
| Typed Inject   |       232.08 |     3.755 |    1.36× |    2 |

### Scope creation

| Subject        | Median ns/op | MAD ns/op | Relative | Rank |
| -------------- | -----------: | --------: | -------: | ---: |
| di-craft       |       29.170 |     0.625 |    1.00× |    1 |
| InversifyJS    |       846.67 |    48.435 |   29.03× |    7 |
| Awilix PROXY   |       118.85 |    10.107 |    4.07× |    3 |
| Awilix CLASSIC |       120.42 |    10.205 |    4.13× |    4 |
| TSyringe       |       183.95 |     4.478 |    6.31× |    6 |
| TypeDI         |       173.96 |     1.875 |    5.96× |    5 |
| Typed Inject   |       32.290 |     1.045 |    1.11× |    2 |

### First scoped resolve

| Subject        | Median ns/op | MAD ns/op | Relative | Rank |
| -------------- | -----------: | --------: | -------: | ---: |
| di-craft       |       55.210 |     1.460 |    1.00× |    1 |
| InversifyJS    |       557.29 |    18.540 |   10.09× |    7 |
| Awilix PROXY   |       55.625 |     0.835 |    1.01× |    2 |
| Awilix CLASSIC |       95.205 |     1.255 |    1.72× |    4 |
| TSyringe       |       126.87 |     1.670 |    2.30× |    5 |
| TypeDI         |       148.33 |     2.920 |    2.69× |    6 |
| Typed Inject   |       67.290 |     1.040 |    1.22× |    3 |

### Warm scoped resolve

| Subject        | Median ns/op | MAD ns/op | Relative | Rank |
| -------------- | -----------: | --------: | -------: | ---: |
| di-craft       |        4.125 |     0.000 |    2.47× |    2 |
| InversifyJS    |       11.437 |     0.104 |    6.86× |    3 |
| Awilix PROXY   |       12.688 |     0.271 |    7.61× |    4 |
| Awilix CLASSIC |       13.521 |     0.188 |    8.11× |    5 |
| TSyringe       |       14.937 |     0.188 |    8.96× |    6 |
| TypeDI         |       41.479 |     0.583 |   24.88× |    7 |
| Typed Inject   |        1.667 |     0.000 |    1.00× |    1 |

### Async teardown

| Subject        | Median ns/op | MAD ns/op | Relative | Rank |
| -------------- | -----------: | --------: | -------: | ---: |
| di-craft       |       98.750 |     1.040 |    1.00× |    1 |
| InversifyJS    |          N/A |       N/A |      N/A |  N/A |
| Awilix PROXY   |       143.54 |     1.255 |    1.45× |    2 |
| Awilix CLASSIC |       144.38 |     1.460 |    1.46× |    3 |
| TSyringe       |       228.34 |     3.955 |    2.31× |    5 |
| TypeDI         |          N/A |       N/A |      N/A |  N/A |
| Typed Inject   |       219.17 |     3.955 |    2.22× |    4 |

## Combined benchmark results

### Median ns/op

Median in ns/op.

| Scenario                     | di-craft | InversifyJS | Awilix PROXY | Awilix CLASSIC | TSyringe | TypeDI | Typed Inject |
| ---------------------------- | -------: | ----------: | -----------: | -------------: | -------: | -----: | -----------: |
| Hot singleton resolve        |    4.188 |      10.271 |        9.729 |          9.521 |   24.730 | 16.479 |       24.042 |
| Transient resolve            |   32.832 |      31.084 |       37.000 |         45.082 |   93.168 | 144.87 |       54.250 |
| Deep graph (10 levels)       |   186.87 |      139.79 |       205.21 |         571.25 |   473.33 | 1202.5 |       301.25 |
| Wide graph (4 dependencies)  |   51.832 |      55.250 |       70.334 |         95.416 |   122.08 | 210.92 |       62.500 |
| Wide graph (10 dependencies) |   126.66 |      125.00 |       150.21 |         182.71 |   242.29 | 527.50 |       105.62 |
| Registration                 |   733.35 |      7891.7 |      13802.1 |        17990.6 |   497.95 |    N/A |       458.30 |
| First resolve                |   171.25 |      1754.2 |       791.04 |         1305.3 |   313.54 | 1167.7 |       232.08 |
| Scope creation               |   29.170 |      846.67 |       118.85 |         120.42 |   183.95 | 173.96 |       32.290 |
| First scoped resolve         |   55.210 |      557.29 |       55.625 |         95.205 |   126.87 | 148.33 |       67.290 |
| Warm scoped resolve          |    4.125 |      11.437 |       12.688 |         13.521 |   14.937 | 41.479 |        1.667 |
| Async teardown               |   98.750 |         N/A |       143.54 |         144.38 |   228.34 |    N/A |       219.17 |

### Relative to fastest

Relative to the fastest subject in each scenario.

| Scenario                     | di-craft | InversifyJS | Awilix PROXY | Awilix CLASSIC | TSyringe | TypeDI | Typed Inject |
| ---------------------------- | -------: | ----------: | -----------: | -------------: | -------: | -----: | -----------: |
| Hot singleton resolve        |    1.00× |       2.45× |        2.32× |          2.27× |    5.91× |  3.94× |        5.74× |
| Transient resolve            |    1.06× |       1.00× |        1.19× |          1.45× |    3.00× |  4.66× |        1.75× |
| Deep graph (10 levels)       |    1.34× |       1.00× |        1.47× |          4.09× |    3.39× |  8.60× |        2.15× |
| Wide graph (4 dependencies)  |    1.00× |       1.07× |        1.36× |          1.84× |    2.36× |  4.07× |        1.21× |
| Wide graph (10 dependencies) |    1.20× |       1.18× |        1.42× |          1.73× |    2.29× |  4.99× |        1.00× |
| Registration                 |    1.60× |      17.22× |       30.12× |         39.26× |    1.09× |    N/A |        1.00× |
| First resolve                |    1.00× |      10.24× |        4.62× |          7.62× |    1.83× |  6.82× |        1.36× |
| Scope creation               |    1.00× |      29.03× |        4.07× |          4.13× |    6.31× |  5.96× |        1.11× |
| First scoped resolve         |    1.00× |      10.09× |        1.01× |          1.72× |    2.30× |  2.69× |        1.22× |
| Warm scoped resolve          |    2.47× |       6.86× |        7.61× |          8.11× |    8.96× | 24.88× |        1.00× |
| Async teardown               |    1.00× |         N/A |        1.45× |          1.46× |    2.31× |    N/A |        2.22× |

### Median ± MAD with relative

Median ± MAD in ns/op; the value in parentheses is relative to the fastest subject.

| Scenario                     |                di-craft |              InversifyJS |              Awilix PROXY |            Awilix CLASSIC |                TSyringe |                  TypeDI |            Typed Inject |
| ---------------------------- | ----------------------: | -----------------------: | ------------------------: | ------------------------: | ----------------------: | ----------------------: | ----------------------: |
| Hot singleton resolve        |   4.188 ± 0.021 (1.00×) |   10.271 ± 0.105 (2.45×) |     9.729 ± 0.083 (2.32×) |     9.521 ± 0.250 (2.27×) |  24.730 ± 0.229 (5.91×) |  16.479 ± 0.292 (3.94×) |  24.042 ± 0.000 (5.74×) |
| Transient resolve            |  32.832 ± 0.166 (1.06×) |   31.084 ± 0.500 (1.00×) |    37.000 ± 0.416 (1.19×) |    45.082 ± 0.336 (1.45×) |  93.168 ± 3.752 (3.00×) |  144.87 ± 2.418 (4.66×) |  54.250 ± 0.584 (1.75×) |
| Deep graph (10 levels)       | 186.87 ± 10.210 (1.34×) |   139.79 ± 1.670 (1.00×) |    205.21 ± 3.120 (1.47×) |   571.25 ± 14.580 (4.09×) | 473.33 ± 10.835 (3.39×) | 1202.5 ± 12.290 (8.60×) |  301.25 ± 8.023 (2.15×) |
| Wide graph (4 dependencies)  |  51.832 ± 0.414 (1.00×) |   55.250 ± 0.418 (1.07×) |    70.334 ± 0.586 (1.36×) |    95.416 ± 2.000 (1.84×) |  122.08 ± 3.334 (2.36×) |  210.92 ± 2.750 (4.07×) |  62.500 ± 0.334 (1.21×) |
| Wide graph (10 dependencies) |  126.66 ± 1.665 (1.20×) |   125.00 ± 0.625 (1.18×) |    150.21 ± 1.665 (1.42×) |    182.71 ± 5.000 (1.73×) |  242.29 ± 2.085 (2.29×) |  527.50 ± 9.790 (4.99×) |  105.62 ± 1.045 (1.00×) |
| Registration                 | 733.35 ± 16.700 (1.60×) | 7891.7 ± 43.750 (17.22×) | 13802.1 ± 107.30 (30.12×) | 17990.6 ± 332.30 (39.26×) | 497.95 ± 20.850 (1.09×) |                     N/A | 458.30 ± 10.450 (1.00×) |
| First resolve                |  171.25 ± 2.705 (1.00×) | 1754.2 ± 82.500 (10.24×) |   791.04 ± 11.463 (4.62×) |   1305.3 ± 202.09 (7.62×) |  313.54 ± 4.790 (1.83×) | 1167.7 ± 21.250 (6.82×) |  232.08 ± 3.755 (1.36×) |
| Scope creation               |  29.170 ± 0.625 (1.00×) | 846.67 ± 48.435 (29.03×) |   118.85 ± 10.107 (4.07×) |   120.42 ± 10.205 (4.13×) |  183.95 ± 4.478 (6.31×) |  173.96 ± 1.875 (5.96×) |  32.290 ± 1.045 (1.11×) |
| First scoped resolve         |  55.210 ± 1.460 (1.00×) | 557.29 ± 18.540 (10.09×) |    55.625 ± 0.835 (1.01×) |    95.205 ± 1.255 (1.72×) |  126.87 ± 1.670 (2.30×) |  148.33 ± 2.920 (2.69×) |  67.290 ± 1.040 (1.22×) |
| Warm scoped resolve          |   4.125 ± 0.000 (2.47×) |   11.437 ± 0.104 (6.86×) |    12.688 ± 0.271 (7.61×) |    13.521 ± 0.188 (8.11×) |  14.937 ± 0.188 (8.96×) | 41.479 ± 0.583 (24.88×) |   1.667 ± 0.000 (1.00×) |
| Async teardown               |  98.750 ± 1.040 (1.00×) |                      N/A |    143.54 ± 1.255 (1.45×) |    144.38 ± 1.460 (1.46×) |  228.34 ± 3.955 (2.31×) |                     N/A |  219.17 ± 3.955 (2.22×) |
<!-- benchmark-report:end -->
