package `in`.devijewels.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavType
import androidx.navigation.compose.*
import androidx.navigation.navArgument
import `in`.devijewels.app.ui.DeviViewModel
import `in`.devijewels.app.ui.components.DeviBottomBar
import `in`.devijewels.app.ui.components.DeviTopAppBar
import `in`.devijewels.app.ui.screens.*
import `in`.devijewels.app.ui.theme.DeviJewelsTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            DeviJewelsTheme {
                DeviAppRoot()
            }
        }
    }
}

@Composable
fun DeviAppRoot(vm: DeviViewModel = viewModel()) {
    val state by vm.state.collectAsState()
    val navController = rememberNavController()
    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = navBackStackEntry?.destination?.route ?: "home"

    val snackbarHostState = remember { SnackbarHostState() }
    LaunchedEffect(state.message, state.error) {
        val msg = state.message ?: state.error
        if (msg != null) {
            snackbarHostState.showSnackbar(msg)
            vm.clearAlerts()
        }
    }

    val cartCount = state.cart?.summary?.itemCount ?: state.user?.stats?.cartCount ?: 0
    val isDetailRoute = currentRoute.startsWith("product/")
    val isOrdersRoute = currentRoute == "orders"

    Scaffold(
        snackbarHost = { SnackbarHost(snackbarHostState) },
        topBar = {
            DeviTopAppBar(
                cartCount = cartCount,
                onSearchClick = { navController.navigate("shop") },
                onWishlistClick = { navController.navigate("wishlist") },
                onBagClick = { navController.navigate("bag") },
                onAccountClick = { navController.navigate("account") },
                onBackClick = if (isDetailRoute || isOrdersRoute) {
                    { navController.popBackStack() }
                } else null,
                titleOverride = if (isOrdersRoute) "Orders & Tracking" else null
            )
        },
        bottomBar = {
            if (!isDetailRoute) {
                val selectedTab = when {
                    currentRoute.startsWith("shop") -> "shop"
                    currentRoute == "wishlist" -> "wishlist"
                    currentRoute == "bag" -> "bag"
                    currentRoute in listOf("account", "orders", "login") -> "account"
                    else -> "home"
                }
                DeviBottomBar(
                    currentRoute = selectedTab,
                    cartCount = cartCount,
                    onNavigate = { route ->
                        navController.navigate(route) {
                            launchSingleTop = true
                        }
                    }
                )
            }
        }
    ) { innerPadding ->
        Box(modifier = Modifier.padding(innerPadding)) {
            NavHost(navController = navController, startDestination = "home") {
                composable("home") {
                    HomeScreen(
                        state = state,
                        resolveImg = vm::resolveImg,
                        onExploreClick = { navController.navigate("shop") },
                        onCategoryClick = { slug -> navController.navigate("shop?category=$slug") },
                        onProductClick = { slug ->
                            vm.loadProductDetail(slug)
                            navController.navigate("product/$slug")
                        },
                        onToggleWishlist = { pid ->
                            vm.toggleWishlist(pid) { navController.navigate("login") }
                        }
                    )
                }

                composable(
                    route = "shop?category={category}",
                    arguments = listOf(navArgument("category") {
                        type = NavType.StringType
                        nullable = true
                        defaultValue = null
                    })
                ) { entry ->
                    val cat = entry.arguments?.getString("category")
                    ShopScreen(
                        state = state,
                        initialCategory = cat,
                        resolveImg = vm::resolveImg,
                        onFilter = vm::filterCatalog,
                        onProductClick = { slug ->
                            vm.loadProductDetail(slug)
                            navController.navigate("product/$slug")
                        },
                        onToggleWishlist = { pid ->
                            vm.toggleWishlist(pid) { navController.navigate("login") }
                        }
                    )
                }

                composable("shop") {
                    ShopScreen(
                        state = state,
                        initialCategory = null,
                        resolveImg = vm::resolveImg,
                        onFilter = vm::filterCatalog,
                        onProductClick = { slug ->
                            vm.loadProductDetail(slug)
                            navController.navigate("product/$slug")
                        },
                        onToggleWishlist = { pid ->
                            vm.toggleWishlist(pid) { navController.navigate("login") }
                        }
                    )
                }

                composable(
                    route = "product/{slug}",
                    arguments = listOf(navArgument("slug") { type = NavType.StringType })
                ) { entry ->
                    val slug = entry.arguments?.getString("slug") ?: ""
                    LaunchedEffect(slug) { vm.loadProductDetail(slug) }
                    ProductDetailScreen(
                        state = state,
                        resolveImg = vm::resolveImg,
                        onAddToCart = { vid, qty ->
                            vm.addToCart(vid, qty) { navController.navigate("login") }
                        },
                        onToggleWishlist = { pid ->
                            vm.toggleWishlist(pid) { navController.navigate("login") }
                        },
                        onCheckPincode = vm::checkPincode,
                        onBookBespoke = vm::bookBespoke,
                        onOpenBag = { navController.navigate("bag") }
                    )
                }

                composable("bag") {
                    BagCheckoutScreen(
                        state = state,
                        resolveImg = vm::resolveImg,
                        onUpdateQty = vm::updateCartItem,
                        onSetBagOptions = vm::setBagOptions,
                        onInitiateCheckout = vm::initiateCheckout,
                        onVerifyPayment = vm::verifyPayment,
                        onRequireLogin = { navController.navigate("login") },
                        onExploreClick = { navController.navigate("shop") },
                        onTrackOrdersClick = { navController.navigate("orders") }
                    )
                }

                composable("wishlist") {
                    WishlistScreen(
                        state = state,
                        resolveImg = vm::resolveImg,
                        onProductClick = { slug ->
                            vm.loadProductDetail(slug)
                            navController.navigate("product/$slug")
                        },
                        onMoveToBag = { vid, pid ->
                            vm.addToCart(vid, 1) { navController.navigate("login") }
                            vm.toggleWishlist(pid) {}
                            navController.navigate("bag")
                        },
                        onRemove = { pid -> vm.toggleWishlist(pid) {} }
                    )
                }

                composable("account") {
                    AccountDashboardScreen(
                        state = state,
                        resolveImg = vm::resolveImg,
                        onOpenOrders = { navController.navigate("orders") },
                        onOpenWishlist = { navController.navigate("wishlist") },
                        onOpenLogin = { navController.navigate("login") },
                        onLogout = { vm.logout { navController.navigate("home") } },
                        onUpdateServerUrl = vm::updateApiBaseUrl
                    )
                }

                composable("orders") {
                    OrdersTrackingScreen(
                        state = state,
                        resolveImg = vm::resolveImg,
                        onFilterOrders = vm::filterOrders,
                        onDownloadInvoice = vm::saveInvoiceToDownloads
                    )
                }

                composable("login") {
                    LoginScreen(
                        state = state,
                        onSendOtp = vm::sendOtp,
                        onVerifyOtp = { id, otp ->
                            vm.verifyOtp(id, otp) {
                                navController.navigate("account") {
                                    popUpTo("login") { inclusive = true }
                                }
                            }
                        },
                        onPasswordLogin = { id, pass ->
                            vm.loginWithPassword(id, pass) {
                                navController.navigate("account") {
                                    popUpTo("login") { inclusive = true }
                                }
                            }
                        },
                        onRegister = { name, phone, email, pass ->
                            vm.registerAccount(name, phone, email, pass) {
                                navController.navigate("account") {
                                    popUpTo("login") { inclusive = true }
                                }
                            }
                        }
                    )
                }
            }
        }
    }
}
