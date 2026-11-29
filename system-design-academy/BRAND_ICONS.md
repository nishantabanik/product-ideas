# Brand icon sources

The palette contains a curated set of 269 cloud services and platform tools, alongside 92 generic building blocks. It is not an exhaustive catalogue of every vendor service.

| Section | Components |
|---|---:|
| AWS | 68 |
| Microsoft Azure | 53 |
| Google Cloud | 45 |
| Platform & DevOps | 30 |
| Data & Messaging | 12 |
| Observability | 23 |
| CI/CD & GitOps | 21 |
| Security | 17 |

## Packaged artwork

- [`@likec4/icons` 1.46.5](https://github.com/likec4/likec4/tree/main/packages/icons): vendor architecture artwork and product logos. Its AWS, Azure, GCP and tech sets are imported by exact icon name, not replaced with generic shapes. The package uses MIT licensing; the underlying product marks remain their owners' trademarks.
- [SVG Logos](https://github.com/gilbarbara/logos) via `@iconify-json/logos` 1.2.21: original-colour product logos.
- [Devicon](https://github.com/devicons/devicon) via `@iconify-json/devicon` 1.2.85: original product artwork.
- [Simple Icons](https://github.com/simple-icons/simple-icons) 16.38.1: brand glyphs rendered with the colour supplied in the package. These are glyph variants, not full multicolour wordmarks.

Package versions are locked in `package-lock.json`. Artwork represents those versions; a vendor may subsequently update its branding. Names and logos identify products and do not imply endorsement. Follow each owner's branding and trademark terms when publishing diagrams.

## Files stored locally in `public/brand`

- [CNCF artwork](https://github.com/cncf/artwork/tree/main/projects): Backstage, cert-manager, Falco, Fluentd, KEDA, Kubescape, Kyverno, Litmus, Thanos and Velero (`projects/<project>/icon/color/<project>-icon-color.svg`).
- [OPA](https://github.com/open-policy-agent/opa/blob/main/logo/logo-144x144.png): `opa.png`.
- [Karpenter](https://github.com/aws/karpenter-provider-aws/blob/main/website/static/logo.png): `karpenter.png`.
- [Grafana Loki](https://github.com/grafana/loki/blob/main/docs/sources/logo.png): `loki.png`.
- [Grafana Mimir](https://github.com/grafana/mimir/blob/main/images/logo.png): `mimir.png`.
- [Grafana Tempo](https://github.com/grafana/tempo/blob/main/docs/sources/tempo/logo_and_name.png): `tempo.png`. The downloaded wordmark is unchanged; its left-hand mark is shown using CSS object positioning.

## Maintaining the catalogue

Edit `scripts/brand-catalog.mjs`, then run `npm run gen:brand` and `npm test`. The generator rejects missing icon references and duplicate IDs. Tests import and render every packaged SVG and verify every local image exists.

Branded services inherit settings and capacity behaviour from their generic base component. These are learning approximations, not vendor benchmarks or pricing. Labs accept a branded component for its generic role (for example, EC2 for Application Server), but not as another cloud's specific service.

Connections are directed: a drag's start node is its source, its end node is its target. The arrowhead and packet animation follow the same source-to-target path, including in exported GIFs. Right-click a connection to reverse or delete it. AI-generated diagrams use the same catalogue and directed edge format; generated architectures still require engineering review.
