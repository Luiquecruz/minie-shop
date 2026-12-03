import type { MessageKey } from './en';

export const ptBRMessages: Record<MessageKey, string> = {
  // Navigation & Global
  'nav.brandAria': 'Início da Minie Shop',
  'nav.currencyLabel': 'Moeda',
  'nav.currencyAria': 'Selecionar moeda de exibição',
  'nav.languageLabel': 'Idioma',
  'nav.languageAria': 'Selecionar idioma da interface',
  'nav.cartAria': 'Carrinho de compras com {count} itens',
  'nav.cartLabel': 'Carrinho',
  'nav.themeGroupAria': 'Tema de cores',
  'nav.themeSystem': 'Sistema',
  'nav.themeLight': 'Claro',
  'nav.themeDark': 'Escuro',
  'search.placeholder': 'Buscar produtos...',
  'search.ariaLabel': 'Buscar produtos',
  'search.clearAria': 'Limpar busca',
  'search.submitAria': 'Enviar busca',
  'search.seeAllResults': 'Ver todos os resultados para',
  'search.noSuggestions': 'Nenhuma sugestão',
  'search.suggestionsError': 'Não foi possível carregar sugestões',
  'search.suggestionsLoading': 'Buscando sugestões...',
  'search.suggestionsAvailableSingular': '1 sugestão disponível',
  'search.suggestionsAvailable': '{count} sugestões disponíveis',
  'search.suggestionsListboxAria': 'Sugestões de busca',

  // Search Results Page
  'searchPage.metaTitle': 'Buscar Produtos | Minie Shop',
  'searchPage.metaTitleWithQuery': 'Busca: {query} | Minie Shop',
  'searchPage.metaDescription':
    'Busque produtos na Minie Shop com correspondência híbrida semântica e textual.',
  'searchPage.badge': 'Busca no Catálogo',
  'searchPage.heading': 'Buscar Produtos',
  'searchPage.resultsHeading': 'Resultados da busca',
  'searchPage.inputLabel': 'Buscar produtos',
  'searchPage.inputPlaceholder': 'O que você está procurando?',
  'searchPage.submitButton': 'Buscar',
  'searchPage.resultsSingular': '1 resultado para {query}',
  'searchPage.resultsPlural': '{count} resultados para {query}',
  'searchPage.noResultsLive': 'Nenhum resultado',
  'searchPage.showingOf': 'Exibindo {loaded} de {total} resultados para',
  'searchPage.updating': 'Atualizando resultados...',
  'searchPage.loadingResults': 'Carregando resultados da busca',
  'searchPage.emptyPromptTitle': 'Digite para buscar produtos',
  'searchPage.emptyPromptText':
    'Busque por nome do produto, categoria ou descreva como pretende utilizá-lo.',
  'searchPage.emptyResultsTitle': 'Nenhum resultado para',
  'searchPage.emptyResultsTip':
    'Revise a ortografia, use termos mais curtos ou explore o catálogo completo.',
  'searchPage.backToCatalog': 'Explorar catálogo',
  'searchPage.loadMore': 'Carregar mais',
  'searchPage.loadingMore': 'Carregando mais...',
  'searchPage.offsetLimitReached':
    'Refine sua busca para ver resultados mais específicos',
  'searchPage.errorTitle': 'Não foi possível concluir a busca',
  'searchPage.errorFallback':
    'A busca está temporariamente indisponível. Tente novamente.',
  'searchPage.retry': 'Tentar novamente',
  'searchPage.loadingRoute': 'Carregando busca...',
  'searchPage.devBadge': 'DEV • mode: {mode} • {ms} ms',

  // Recommendations & Carousel
  'recommendations.relatedTitle': 'Você também pode gostar',
  'recommendations.upsellTitle': 'Alternativas para considerar',
  'recommendations.crossSellTitle': 'Combine com o seu pedido',
  'recommendations.previousAria': 'Produtos anteriores em {title}',
  'recommendations.nextAria': 'Próximos produtos em {title}',
  'recommendations.previousLabel': 'Anterior',
  'recommendations.nextLabel': 'Próximo',
  'recommendations.carouselRoleDescription': 'carrossel',
  'recommendations.loadingAria': 'Carregando {title}',
  'recommendations.devErrorBadge': 'DEV • Erro ao carregar recomendações ({code})',

  // Pricing
  'price.currentPriceAria': 'Preço atual {price}',

  // Catalog / PLP
  'plp.metaTitle': 'Catálogo de Produtos | Minie Shop',
  'plp.metaDescription':
    'Explore produtos selecionados na Minie Shop com filtros em tempo real, preços transparentes e entrega rápida.',
  'plp.badge': 'Coleção Completa',
  'plp.title': 'Catálogo de Produtos',
  'plp.subtitle':
    'Explore nossa coleção selecionada com filtros estruturados, disponibilidade ao vivo e preços transparentes.',
  'plp.sortLabel': 'Ordenar por:',
  'plp.sortAria': 'Ordenar produtos',
  'plp.sort.newest': 'Mais recentes',
  'plp.sort.price_asc': 'Menor preço',
  'plp.sort.price_desc': 'Maior preço',
  'plp.sort.name_asc': 'Nome (A - Z)',
  'plp.sort.relevance': 'Relevância',
  'plp.resultsUpdated': 'Resultados atualizados',
  'plp.resultsUpdatedWithCount':
    'Resultados atualizados: {count} produtos disponíveis',
  'plp.showingLoaded': 'Exibindo {count} produtos carregados',
  'plp.showingLoadedOf': 'Exibindo {loaded} de {total} produtos',
  'plp.updating': 'Atualizando resultados...',
  'plp.loadingProducts': 'Carregando produtos',
  'plp.loadMore': 'Carregar mais',
  'plp.loadingMore': 'Carregando mais...',
  'plp.errorTitle': 'Não foi possível carregar os produtos',
  'plp.errorFallback':
    'Não foi possível carregar os produtos. Tente novamente.',
  'plp.retry': 'Tentar novamente',
  'plp.retrying': 'Tentando...',
  'plp.emptyTitle': 'Nenhum produto encontrado',
  'plp.emptyText': 'Tente ajustar os filtros ou os termos de busca.',
  'plp.clearFilters': 'Limpar filtros',
  'plp.dismissNotification': 'Dispensar notificação',

  // Filters Sidebar / Panel
  'filters.formAria': 'Filtros do catálogo',
  'filters.heading': 'Filtros',
  'filters.clearAll': 'Limpar tudo',
  'filters.categoriesLegend': 'Categorias',
  'filters.allCategories': 'Todas as categorias',
  'filters.priceLegend': 'Faixa de preço',
  'filters.minPriceLabel': 'Preço mín. ({currency})',
  'filters.maxPriceLabel': 'Preço máx. ({currency})',
  'filters.availabilityLegend': 'Disponibilidade',
  'filters.inStockOnly': 'Apenas em estoque',
  'filters.yes': 'Sim',
  'filters.no': 'Não',
  'filters.minValue': 'Mín',
  'filters.maxValue': 'Máx',

  // Product Card
  'card.viewDetails': 'Ver detalhes de {name}',
  'card.highlightsAria': 'Destaques do produto',
  'card.inStock': 'Em estoque',
  'card.outOfStock': 'Fora de estoque',
  'card.addToCart': 'Adicionar',
  'card.addToCartAria': 'Adicionar {name} ao carrinho',
  'card.saveFavorite': 'Salvar nos favoritos',
  'card.removeFavorite': 'Remover dos favoritos',
  'card.addFavoriteAria': 'Adicionar {name} aos favoritos',
  'card.removeFavoriteAria': 'Remover {name} dos favoritos',

  // Product Image
  'image.unavailable': 'Imagem indisponível',

  // PDP
  'pdp.metaDescriptionFallback':
    'Compre {name} na Minie Shop com o melhor preço e entrega rápida.',
  'pdp.breadcrumbAria': 'Trilha de navegação',
  'pdp.breadcrumbCatalog': 'Catálogo',
  'pdp.galleryAria': 'Galeria de imagens do produto',
  'pdp.detailsAria': 'Detalhes do produto',
  'pdp.saved': 'Salvo',
  'pdp.save': 'Salvar',
  'pdp.inStock': 'Em estoque',
  'pdp.outOfStock': 'Fora de estoque',
  'pdp.addToCart': 'Adicionar ao carrinho',
  'pdp.buyNow': 'Comprar agora',
  'pdp.buyNowAria': 'Comprar {name} agora',
  'pdp.floatingBarAria': 'Ações rápidas',
  'pdp.addedToCart': '"{name}" adicionado ao carrinho!',
  'pdp.proceedingToCheckout': 'Seguindo para o checkout com "{name}"!',
  'pdp.tabDescription': 'Descrição',
  'pdp.tabSpecs': 'Especificações',
  'pdp.noSpecs': 'Nenhum atributo técnico cadastrado para este produto.',
  'pdp.errorTitle': 'Não foi possível carregar o produto',
  'pdp.errorFallback': 'Não foi possível carregar este produto no momento.',
  'pdp.backToCatalog': 'Voltar ao catálogo',
  'pdp.swipeHint': 'Deslize para explorar as fotos',
  'pdp.assuranceShipping': 'Envio expresso rápido',
  'pdp.assuranceWarranty': 'Garantia oficial de 12 meses',
  'pdp.assuranceReturn': 'Devolução gratuita em até 30 dias',

  // MiniCart
  'miniCart.drawerAria': 'Gaveta do carrinho de compras',
  'miniCart.title': 'Seu Carrinho',
  'miniCart.closeAria': 'Fechar gaveta do carrinho',
  'miniCart.emptyTitle': 'Seu carrinho está vazio',
  'miniCart.emptyDesc':
    'Parece que você ainda não adicionou nenhum produto ao carrinho.',
  'miniCart.exploreCatalog': 'Explorar catálogo',
  'miniCart.removeItemAria': 'Remover {name} do carrinho',
  'miniCart.unitPriceEach': '({price} cada)',
  'miniCart.availableCount': '{count} disponíveis',
  'miniCart.subtotal': 'Subtotal',
  'miniCart.total': 'Total',
  'miniCart.taxNote': 'Frete e impostos calculados no checkout.',
  'miniCart.proceedToCheckout': 'Finalizar compra',
  'miniCart.viewFullCart': 'Ver carrinho completo',
  'miniCart.checkoutNotice':
    'O fluxo de checkout estará disponível na próxima versão.',
  'miniCart.updatingItemPrice': 'Atualizando preço do item',
  'miniCart.updatingSubtotal': 'Atualizando subtotal',
  'miniCart.updatingTotal': 'Atualizando total',
  'miniCart.liveUpdatingTotals': 'Atualizando totais em {currency}...',
  'miniCart.liveSubtotalUpdated': 'Subtotal do carrinho em {currency}: {amount}',

  // Cart Page
  'cart.metaTitle': 'Carrinho de Compras | Minie Shop',
  'cart.metaTitleWithCount': 'Carrinho de Compras ({count}) | Minie Shop',
  'cart.metaDescription':
    'Revise seu carrinho, ajuste quantidades, aplique cupons e escolha a forma de envio na Minie Shop.',
  'cart.breadcrumbAria': 'Trilha de navegação',
  'cart.breadcrumbCatalog': 'Catálogo',
  'cart.title': 'Carrinho de Compras',
  'cart.unitSingular': 'unidade',
  'cart.unitPlural': 'unidades',
  'cart.clearCart': 'Limpar carrinho',
  'cart.emptySectionAria': 'Carrinho de compras vazio',
  'cart.emptyTitle': 'Seu carrinho de compras está vazio',
  'cart.emptyDesc':
    'Explore o catálogo para adicionar produtos, aplicar cupons promocionais e escolher o método de envio.',
  'cart.exploreCatalog': 'Explorar catálogo',
  'cart.itemsSectionAria': 'Itens do carrinho',
  'cart.viewItemAria': 'Ver {name}',
  'cart.remove': 'Remover',
  'cart.removeItemAria': 'Remover {name} do carrinho',
  'cart.eachPrice': '{price} cada',
  'cart.updatingUnitPrice': 'Atualizando preço unitário',
  'cart.updatingLineTotal': 'Atualizando total do item',
  'cart.decreaseQty': 'Diminuir quantidade',
  'cart.increaseQty': 'Aumentar quantidade',
  'cart.decreaseQtyFor': 'Diminuir quantidade de {name}',
  'cart.increaseQtyFor': 'Aumentar quantidade de {name}',
  'cart.qtyLabel': 'Quantidade do produto',
  'cart.qtyLabelFor': 'Quantidade de {name}',
  'cart.inStockCount': '{count} em estoque',
  'cart.validatingStock': 'Validando estoque',
  'cart.validatingStockEllipsis': 'Validando estoque...',
  'cart.lineTotal': 'Total do item',
  'cart.stockValidateError': 'Não foi possível validar o estoque agora.',
  'cart.maxStockReached': 'Estoque máximo atingido ({max} unidades).',
  'cart.onlyAvailableInStock': 'Apenas {max} unidades disponíveis em estoque.',
  'cart.outOfStockWarning': 'Este produto está indisponível no momento.',
  'cart.quoteError':
    'Não foi possível atualizar os preços do carrinho para a moeda selecionada.',
  'cart.retry': 'Tentar novamente',

  // Cart Promo
  'cart.promoHeading': 'Cupom Promocional',
  'cart.promoInputLabel': 'Código promocional',
  'cart.promoPlaceholder': 'Digite MINIE10, MINIE20 ou FREESHIP',
  'cart.promoApply': 'Aplicar',
  'cart.promoChipsAria': 'Cupons disponíveis',
  'cart.promoRemoveAria': 'Remover cupom {code}',
  'cart.promoRemove': 'Remover',
  'cart.promo.MINIE10': '10% de desconto no subtotal dos itens',
  'cart.promo.MINIE20': '20% de desconto no subtotal dos itens',
  'cart.promo.FREESHIP': 'Frete grátis nas modalidades Padrão ou Expresso',
  'cart.promo.emptyError': 'Informe um código promocional para aplicar.',
  'cart.promo.invalidError':
    'O código promocional "{code}" é inválido. Tente MINIE10, MINIE20 ou FREESHIP.',

  // Cart Shipping
  'cart.shippingHeading': 'Método de Envio',
  'cart.shippingFree': 'Grátis',
  'cart.updatingShippingPrice': 'Atualizando valor do frete',
  'cart.shipping.standard.name': 'Entrega Padrão',
  'cart.shipping.standard.eta': '5-7 dias úteis',
  'cart.shipping.express.name': 'Entrega Expressa',
  'cart.shipping.express.eta': '1-2 dias úteis',
  'cart.shipping.pickup.name': 'Retirar na Loja',
  'cart.shipping.pickup.eta': 'Pronto em 2 horas',

  // Cart Order Note
  'cart.noteHeading': 'Observações do Pedido e Entrega',
  'cart.noteHint':
    'Adicione instruções para presente ou preferências de entrega.',
  'cart.notePlaceholder':
    'Ex.: Deixar na portaria, embrulhar para presente...',
  'cart.noteCounter': '{length}/{max} caracteres',

  // Cart Summary
  'cart.summaryHeading': 'Resumo do Pedido',
  'cart.freeShippingAddMoreBefore': 'Adicione mais ',
  'cart.freeShippingAddMoreAfter': ' para ganhar Entrega Padrão grátis',
  'cart.freeShippingUnlocked': 'Você desbloqueou a Entrega Padrão grátis!',
  'cart.freeShippingProgressAria': 'Progresso para frete padrão grátis',
  'cart.subtotalWithUnits': 'Subtotal ({count} unidades)',
  'cart.promoLine': 'Cupom ({code})',
  'cart.shippingLine': 'Frete ({name})',
  'cart.noteAttached': 'Observação anexada',
  'cart.estimatedTotal': 'Total Estimado',
  'cart.updatingSubtotal': 'Atualizando subtotal',
  'cart.updatingDiscount': 'Atualizando desconto',
  'cart.updatingShipping': 'Atualizando frete',
  'cart.updatingEstimatedTotal': 'Atualizando total estimado',
  'cart.checkoutNotice':
    'O fluxo de checkout estará disponível na próxima versão.',
  'cart.proceedToCheckout': 'Finalizar compra',
  'cart.continueShopping': 'Continuar comprando',

  // 404 Page
  'notFound.metaTitle': 'Página Não Encontrada | Minie Shop',
  'notFound.metaDescription':
    'A página ou o produto solicitado não foi encontrado.',
  'notFound.badge': '404',
  'notFound.title': 'Produto ou Página Não Encontrada',
  'notFound.description':
    'Não conseguimos encontrar o recurso que você procura. Ele pode ter sido removido ou movido para outro endereço.',
  'notFound.backToCatalog': 'Voltar ao catálogo',

  // Favorites error
  'favorites.toggleError':
    'Não foi possível atualizar o favorito. Sua alteração foi revertida.',

  // Accessibility & Error Boundary
  'a11y.skipToContent': 'Pular para o conteúdo principal',
  'pdp.tabsAria': 'Abas de informações do produto',
  'errorBoundary.title': 'Algo deu errado',
  'errorBoundary.description':
    'Ocorreu um erro inesperado ao renderizar esta seção.',
  'errorBoundary.retry': 'Tentar novamente',
  'errorBoundary.backToCatalog': 'Voltar ao catálogo',

  // Checkout Page
  'checkout.metaTitle': 'Finalizar Compra | Minie Shop',
  'checkout.metaDescription':
    'Conclua seu pedido como visitante com Pix ou cartão de crédito parcelado.',
  'checkout.title': 'Finalizar Compra',
  'checkout.subtitle':
    'Compra rápida como visitante — não é necessário criar conta para concluir seu pedido.',
  'checkout.guestBadge': 'Compra como visitante',
  'checkout.simulationNoticeTitle': 'Ambiente de checkout simulado',
  'checkout.simulationNoticeBody':
    'Pedidos e pagamentos nesta versão são simulados localmente para demonstração. Nenhuma cobrança real será realizada.',
  'checkout.emptyTitle': 'Seu carrinho está vazio',
  'checkout.emptyDescription':
    'Adicione pelo menos um item ao carrinho antes de prosseguir para o checkout.',
  'checkout.exploreCatalog': 'Explorar Catálogo',
  'checkout.viewCart': 'Ver Carrinho',
  'checkout.mobileSummaryToggle': 'Resumo do pedido ({count} itens) · {total}',
  'checkout.summaryHeading': 'Resumo do Pedido',
  'checkout.editCart': 'Editar carrinho',
  'checkout.itemsCount': '{count} itens',
  'checkout.subtotal': 'Subtotal',
  'checkout.discount': 'Desconto ({code})',
  'checkout.shipping': 'Frete ({name})',
  'checkout.free': 'Grátis',
  'checkout.installmentInterest': 'Juros do parcelamento',
  'checkout.total': 'Total',
  'checkout.quoteMismatchNotice':
    'Atualizando os valores na moeda selecionada. Aguarde ou tente novamente antes de finalizar o pedido.',
  'checkout.errorSummaryTitle': 'Revise {count} campo(s) antes de enviar:',
  'checkout.postalCodeAutofilled':
    'Campos de endereço preenchidos a partir do CEP.',
  'checkout.declineTitle': 'Pagamento com cartão recusado',
  'checkout.declineBody':
    'O emissor recusou este cartão simulado. Você pode tentar outro cartão ou mudar para Pix com um clique sem perder seus dados.',
  'checkout.switchToPix': 'Mudar para Pix',

  // Section 1 — Identification
  'checkout.section1Title': '1. Identificação',
  'checkout.fullNameLabel': 'Nome completo',
  'checkout.fullNamePlaceholder': 'Ada Lovelace',
  'checkout.emailLabel': 'E-mail',
  'checkout.emailPlaceholder': 'ada@exemplo.com',
  'checkout.phoneLabel': 'Telefone',
  'checkout.phonePlaceholder': '(11) 99999-8888',
  'checkout.phoneDescription':
    'Usado exclusivamente para atualizações e notificações da entrega.',
  'checkout.cpfLabel': 'CPF',
  'checkout.cpfPlaceholder': '000.000.000-00',
  'checkout.cpfDescription':
    'Necessário para emissão da nota fiscal eletrônica (NF-e) e confirmação do Pix.',

  // Section 2 — Delivery
  'checkout.section2Title': '2. Entrega',
  'checkout.postalCodeLabel': 'CEP',
  'checkout.postalCodePlaceholder': '01001-000',
  'checkout.postalCodeSearching': 'Buscando CEP...',
  'checkout.streetLabel': 'Logradouro',
  'checkout.streetPlaceholder': 'Nome da rua ou avenida',
  'checkout.numberLabel': 'Número',
  'checkout.numberPlaceholder': '100',
  'checkout.complementLabel': 'Complemento (opcional)',
  'checkout.complementPlaceholder': 'Apto, sala, bloco',
  'checkout.neighborhoodLabel': 'Bairro',
  'checkout.neighborhoodPlaceholder': 'Bairro',
  'checkout.cityLabel': 'Cidade',
  'checkout.cityPlaceholder': 'Cidade',
  'checkout.stateLabel': 'Estado (UF)',
  'checkout.statePlaceholder': 'Selecione o estado',
  'checkout.shippingMethodLabel': 'Método de entrega',
  'checkout.shippingMethodHint': 'Sincronizado com a seleção do carrinho.',

  // Section 3 — Payment
  'checkout.section3Title': '3. Pagamento',
  'checkout.paymentPixTitle': 'Pix',
  'checkout.paymentPixSubtitle': 'Aprovação instantânea · QR Code válido por 1 hora',
  'checkout.paymentPixInfo':
    'Após finalizar o pedido, geraremos um QR Code Pix simulado e um código copia e cola válido por 60 minutos.',
  'checkout.paymentCardTitle': 'Cartão de Crédito',
  'checkout.paymentCardSubtitle': 'Até 5x sem juros · até 12x',
  'checkout.cardNumberLabel': 'Número do cartão',
  'checkout.cardNumberPlaceholder': '0000 0000 0000 0000',
  'checkout.cardBrandDetected': 'Bandeira detectada: {brand}',
  'checkout.cardholderLabel': 'Nome no cartão',
  'checkout.cardholderPlaceholder': 'Nome impresso no cartão',
  'checkout.expiryLabel': 'Validade (MM/AA)',
  'checkout.expiryPlaceholder': '12/30',
  'checkout.cvvLabel': 'Código de segurança (CVV)',
  'checkout.cvvPlaceholder': '123',
  'checkout.cvvHintDefault': '3 dígitos no verso do cartão.',
  'checkout.cvvHintAmex': '4 dígitos na frente do cartão Amex.',
  'checkout.installmentsLabel': 'Parcelas',
  'checkout.installmentInterestFree': '{count}x de {amount} sem juros',
  'checkout.installmentWithInterest':
    '{count}x de {amount} (+{rate}% · total {total})',
  'checkout.installmentFirstNote':
    'Primeira parcela de {first} (inclui {diff} centavo(s) de ajuste); demais de {rest}.',
  'checkout.submitOrder': 'Finalizar pedido · {total}',
  'checkout.submitOrderPending': 'Finalizar pedido',
  'checkout.submittingOrder': 'Processando pedido...',

  // Checkout Zod Error Codes
  'checkout.error.fullNameRequired': 'Informe seu nome completo.',
  'checkout.error.fullNameTooShort':
    'O nome completo deve ter pelo menos 2 caracteres.',
  'checkout.error.fullNameTooLong':
    'O nome completo deve ter no máximo 120 caracteres.',
  'checkout.error.invalidEmail': 'Informe um endereço de e-mail válido.',
  'checkout.error.invalidPhone':
    'Informe um telefone brasileiro válido com DDD (10 ou 11 dígitos).',
  'checkout.error.invalidCpf': 'Informe um CPF válido com 11 dígitos.',
  'checkout.error.invalidPostalCode': 'Informe um CEP válido com 8 dígitos.',
  'checkout.error.streetRequired': 'Informe o logradouro.',
  'checkout.error.streetTooLong':
    'O logradouro deve ter no máximo 160 caracteres.',
  'checkout.error.numberRequired': 'Informe o número.',
  'checkout.error.numberTooLong':
    'O número deve ter no máximo 30 caracteres.',
  'checkout.error.invalidComplement': 'O complemento deve ser um texto válido.',
  'checkout.error.complementTooLong':
    'O complemento deve ter no máximo 120 caracteres.',
  'checkout.error.neighborhoodRequired': 'Informe o bairro.',
  'checkout.error.neighborhoodTooLong':
    'O bairro deve ter no máximo 120 caracteres.',
  'checkout.error.cityRequired': 'Informe a cidade.',
  'checkout.error.cityTooLong': 'A cidade deve ter no máximo 120 caracteres.',
  'checkout.error.invalidState': 'Selecione um estado brasileiro válido (UF).',
  'checkout.error.invalidCardNumber': 'Informe um número de cartão válido.',
  'checkout.error.cardholderRequired': 'Informe o nome impresso no cartão.',
  'checkout.error.cardholderTooLong':
    'O nome no cartão deve ter no máximo 120 caracteres.',
  'checkout.error.invalidCardExpiry':
    'Informe a validade no formato MM/AA.',
  'checkout.error.cardExpired': 'A data de validade do cartão já expirou.',
  'checkout.error.invalidCvv': 'Informe um CVV válido com 3 dígitos.',
  'checkout.error.invalidCvvAmex':
    'Informe um CVV Amex válido com 4 dígitos.',
  'checkout.error.invalidInstallments':
    'Selecione uma opção de parcelamento válida.',

  // Order Confirmation Page
  'confirmation.metaTitle': 'Confirmação do Pedido | Minie Shop',
  'confirmation.metaDescription':
    'Veja a confirmação do seu pedido simulado, itens, endereço de entrega e instruções de pagamento.',
  'confirmation.simulationNoticeTitle': 'Confirmação de pedido simulado',
  'confirmation.simulationNoticeBody':
    'Este pedido e qualquer QR Code Pix exibido abaixo são simulados localmente para demonstração. Nenhum pagamento ou cobrança real foi processado.',
  'confirmation.title': 'Pedido recebido',
  'confirmation.orderNumberLabel': 'Número do pedido',
  'confirmation.placedAtLabel': 'Realizado em',
  'confirmation.status.confirmed': 'Confirmado',
  'confirmation.status.awaiting_payment': 'Aguardando pagamento Pix',
  'confirmation.status.cancelled': 'Cancelado (Pix expirado)',
  'confirmation.customerHeading': 'Dados do cliente',
  'confirmation.documentLabel': 'Documento',
  'confirmation.addressHeading': 'Endereço de entrega',
  'confirmation.itemsHeading': 'Itens do pedido',
  'confirmation.paymentHeading': 'Detalhes do pagamento',
  'confirmation.pixHeading': 'Pague com Pix',
  'confirmation.pixInstructions':
    'Escaneie o QR Code ou copie o código Pix abaixo em até 1 hora para concluir este pagamento simulado.',
  'confirmation.pixCopyCode': 'Copiar código Pix',
  'confirmation.pixCopied': 'Código Pix copiado para a área de transferência.',
  'confirmation.pixCopyManualFallback':
    'Cópia automática indisponível. Selecione o código Pix acima para copiá-lo manualmente.',
  'confirmation.memoryOnlyNotice':
    'O armazenamento do navegador está restrito; este pedido simulado está mantido apenas na memória desta aba e não sobreviverá a uma recarga completa.',
  'confirmation.pixExpiresAt': 'Expira às {time}',
  'confirmation.pixCountdown': 'Tempo restante: {remaining}',
  'confirmation.pixExpiredTitle': 'Prazo do Pix expirado',
  'confirmation.pixExpiredBody':
    'O prazo de 1 hora do Pix expirou antes da confirmação, portanto este pedido foi marcado como cancelado. Você pode iniciar um novo pedido quando quiser.',
  'confirmation.pixStartNewOrder': 'Iniciar novo pedido',
  'confirmation.cardSummaryLabel': '{brand} terminado em {last4}',
  'confirmation.cardInstallmentsSummary':
    '{count}x ({first} na 1ª · {rest} nas demais)',
  'confirmation.accountTeaserTitle': 'Salve seus dados para a próxima compra',
  'confirmation.accountTeaserBody':
    'Contas de cliente e endereços salvos chegarão em uma versão futura para acelerar compras recorrentes.',
  'confirmation.continueShopping': 'Continuar comprando',
  'confirmation.loadErrorTitle': 'Não foi possível carregar o pedido',
  'confirmation.loadErrorBody':
    'Não conseguimos consultar este pedido no momento. Tente novamente em instantes.',
  'confirmation.retryLoad': 'Tentar novamente',
  'confirmation.notFoundTitle': 'Pedido não encontrado',
  'confirmation.notFoundBody':
    'Não encontramos este pedido nesta sessão do navegador. Pedidos simulados ficam armazenados apenas durante a sessão atual.',
  'confirmation.backToCatalog': 'Voltar ao catálogo',
};
