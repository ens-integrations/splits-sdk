import { Address } from 'viem'
import { mainnet } from 'viem/chains'
import { normalize } from 'viem/ens'

import { SplitsPublicClient } from '../types'

const fetchEnsNames = async (
  publicClient: SplitsPublicClient,
  addresses: Address[],
): Promise<(string | null)[]> => {
  // Do nothing if not on mainnet
  const providerNetwork = await publicClient.getChainId()
  if (providerNetwork !== 1) return Array(addresses.length).fill(null)

  return Promise.all(
    addresses.map((address) =>
      publicClient.getEnsName({
        address,
        // Set explicitly so that clients without a configured chain work too
        universalResolverAddress:
          mainnet.contracts.ensUniversalResolver.address,
      }),
    ),
  )
}

export const addEnsNames = async (
  publicClient: SplitsPublicClient,
  recipients: { address: Address; ensName?: string }[],
): Promise<void> => {
  const addresses = recipients.map((recipient) => recipient.address)
  const allNames = await fetchEnsNames(publicClient, addresses)

  allNames.map((ens, index) => {
    if (ens) {
      try {
        if (normalize(ens)) {
          recipients[index].ensName = ens
        }
      } catch (e) {
        // If normalize generates an error let's just ignore for now and not add the ens
        return
      }
    }
  })
}
