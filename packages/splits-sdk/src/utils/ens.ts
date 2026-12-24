import {
  Address,
  BaseError,
  ContractFunctionRevertedError,
  createPublicClient,
  custom,
} from 'viem'
import { mainnet } from 'viem/chains'
import { normalize } from 'viem/ens'

import { SplitsPublicClient } from '../types'

const fetchEnsNames = async (
  publicClient: SplitsPublicClient,
  addresses: Address[],
): Promise<(string | null)[]> => {
  // Do nothing if not on mainnet
  const providerNetwork = await publicClient.getChainId()
  if (providerNetwork !== 1) return Array(addresses.length).fill(undefined)

  // Names are looked up one address at a time, so batch the calls to avoid
  // sending a separate request for every recipient
  const ensClient = createPublicClient({
    batch: { multicall: { batchSize: 2 ** 14 } },
    ccipRead: publicClient.ccipRead,
    chain: mainnet,
    transport: custom(publicClient, { retryCount: 0 }),
  })

  return Promise.all(
    addresses.map(async (address) => {
      try {
        return await ensClient.getEnsName({ address })
      } catch (e) {
        // The lookup reverts for malformed names, ignore those so that the other names still load
        if (
          e instanceof BaseError &&
          e.walk((err) => err instanceof ContractFunctionRevertedError)
        )
          return null
        throw e
      }
    }),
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
