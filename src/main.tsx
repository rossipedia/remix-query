import {
  MutationObserver,
  QueryClient,
  QueryObserver,
  type MutationObserverOptions,
  type QueryKey,
  type QueryObserverOptions,
} from '@tanstack/query-core'
import { createRoot, on, type Handle, type RemixNode } from 'remix/ui'

function QueryProvider(handle: Handle<{ client: QueryClient }, QueryClient>) {
  handle.context.set(handle.props.client)
  return ({ children }: { children: RemixNode }) => children
}

function queryOptions<
  TQueryFnData = unknown,
  TError = Error,
  TData = TQueryFnData,
  TQueryData = TQueryFnData,
  TQueryKey extends QueryKey = QueryKey,
  TPageParam = never,
>(
  options: QueryObserverOptions<
    TQueryFnData,
    TError,
    TData,
    TQueryData,
    TQueryKey,
    TPageParam
  >,
) {
  return options
}

function defineQuery<
  TQueryFnData = unknown,
  TError = Error,
  TData = TQueryFnData,
  TQueryData = TQueryFnData,
  TQueryKey extends QueryKey = QueryKey,
  TPageParam = never,
>(
  handle: Handle,
  options: QueryObserverOptions<
    TQueryFnData,
    TError,
    TData,
    TQueryData,
    TQueryKey,
    TPageParam
  >,
) {
  const client = handle.context.get(QueryProvider)
  const defaultOptions = client.defaultQueryOptions(options)
  const observer = new QueryObserver(client, defaultOptions)
  const unsubscribe = observer.subscribe(handle.update)
  handle.signal.addEventListener('abort', unsubscribe, { once: true })
  return () => observer.getCurrentResult()
}

function mutationOptions<
  TData = unknown,
  TError = Error,
  TVariables = void,
  TOnMutateResult = unknown,
>(
  options: MutationObserverOptions<TData, TError, TVariables, TOnMutateResult>,
) {
  return options
}

function defineMutation<
  TData = unknown,
  TError = Error,
  TVariables = void,
  TOnMutateResult = unknown,
>(
  handle: Handle,
  options: MutationObserverOptions<TData, TError, TVariables, TOnMutateResult>,
) {
  const client = handle.context.get(QueryProvider)
  const observer = new MutationObserver(
    client,
    client.defaultMutationOptions(options),
  )
  handle.signal.addEventListener('abort', observer.subscribe(handle.update))
  return () => observer.getCurrentResult()
}

type Product = { id: number; title: string; stock: number; price: number }
type NewProduct = Omit<Product, 'id'>

function productsQuery() {
  return queryOptions({
    queryKey: ['products'],
    async queryFn({ signal }: { signal: AbortSignal }) {
      await wait(1000, signal)
      const response = await fetch('https://dummyjson.com/products?limit=10')
      const json = await response.json()
      return json as { products: Product[] }
    },
  })
}

function addProductsMutation() {
  return mutationOptions({
    async mutationFn(_: NewProduct) {
      // simulate a POST
      await wait(1000)
    },
  })
}

function App(handle: Handle) {
  // `defineQuery` is the setup-scope equivalent to `useQuery`. Note this
  // returns a "reader" function to get the current query status since we have
  // separate scopes and we want to read updates in the render scope
  const getProducts = defineQuery(handle, productsQuery())
  const addProduct = defineMutation(handle, addProductsMutation())

  return () => {
    const { data, isPending } = getProducts()
    const { mutate: add, isPending: isSubmitting } = addProduct()
    return (
      <div class="bg-base-300 text-base-content prose container m-8 mx-auto rounded border border-gray-700 p-8 shadow">
        <h1>Products:</h1>
        {isPending && <p>Fetching Products...</p>}
        {!isPending && data && (
          <ul>
            {data.products.map((p) => (
              <li key={p.id}>{p.title}</li>
            ))}
          </ul>
        )}
        <hr />
        <button
          class="btn btn-primary"
          mix={[
            on('click', () => {
              add({
                title: 'New Product',
                price: 10,
                stock: 25,
              })
            }),
          ]}
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Adding...' : 'Add Product'}
        </button>
      </div>
    )
  }
}

function bootstrap() {
  const client = new QueryClient()
  createRoot(document.getElementById('root')!).render(
    <QueryProvider client={client}>
      <App />
    </QueryProvider>,
  )
}

bootstrap()

function wait(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve) => {
    const timeout = window.setTimeout(() => {
      cleanup()
      resolve()
    }, ms)
    const cleanup = () => {
      window.clearTimeout(timeout)
      signal?.removeEventListener('abort', cleanup)
    }
    signal?.addEventListener('abort', cleanup, { once: true })
  })
}
