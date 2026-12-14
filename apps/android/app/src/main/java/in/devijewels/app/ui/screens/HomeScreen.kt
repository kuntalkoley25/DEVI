package `in`.devijewels.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import kotlinx.coroutines.delay
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import `in`.devijewels.app.data.ProductSummaryDto
import `in`.devijewels.app.ui.DeviUiState
import `in`.devijewels.app.ui.components.DeviGoldButton
import `in`.devijewels.app.ui.components.formatInr
import `in`.devijewels.app.ui.theme.*

@Composable
fun HomeScreen(
    state: DeviUiState,
    resolveImg: (String?) -> String,
    onExploreClick: () -> Unit,
    onCategoryClick: (String) -> Unit,
    onProductClick: (String) -> Unit,
    onToggleWishlist: (String) -> Unit
) {
    val wishlistIds = state.wishlist.map { it.productId }.toSet()

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(IvoryBg),
        contentPadding = PaddingValues(bottom = 24.dp)
    ) {
        // Horizontal quick nav strip matching mobile video 00:00
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(IvoryBg)
                    .padding(horizontal = 16.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                listOf("Shop" to "", "Collections" to "Bridal", "The Atelier" to "", "Bridal" to "Bridal").forEach { (label, occ) ->
                    Text(
                        text = label,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                        color = InkText,
                        modifier = Modifier.clickable {
                            if (occ.isNotEmpty()) onCategoryClick("all") else onExploreClick()
                        }
                    )
                }
            }
        }

        // Hero Banner matching Screenshot 6 & mobile video 00:00
        item {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(250.dp)
                    .background(CreamSurface)
            ) {
                AsyncImage(
                    model = resolveImg("/images/hero-bridal.jpg"),
                    contentDescription = "Bridal Edit Hero",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.horizontalGradient(
                                colors = listOf(
                                    Color(0xF5F7F2E7),
                                    Color(0xCCFAF7F0),
                                    Color(0x22FAF7F0)
                                )
                            )
                        )
                )
                Column(
                    modifier = Modifier
                        .align(Alignment.CenterStart)
                        .padding(horizontal = 20.dp)
                        .fillMaxWidth(0.72f),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = "✦ THE BRIDAL EDIT ✦",
                        fontSize = 10.sp,
                        letterSpacing = 2.sp,
                        fontWeight = FontWeight.Bold,
                        color = GoldDeep
                    )
                    Text(
                        text = "Elegance in\nEvery Detail.",
                        fontFamily = FontFamily.Serif,
                        fontSize = 30.sp,
                        lineHeight = 32.sp,
                        fontWeight = FontWeight.Medium,
                        color = InkText
                    )
                    Text(
                        text = "Exquisite handcrafted imitation jewellery for life's celebrations.",
                        fontSize = 12.sp,
                        lineHeight = 17.sp,
                        color = Color(0xFF4B4237)
                    )
                    Spacer(Modifier.height(2.dp))
                    DeviGoldButton(
                        text = "Explore the Collection →",
                        onClick = onExploreClick
                    )
                }
            }
        }

        // Shop by Category circular icons
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 20.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(
                    text = "Shop by Category",
                    fontFamily = FontFamily.Serif,
                    fontSize = 22.sp,
                    fontWeight = FontWeight.Medium,
                    color = InkText
                )
                Spacer(Modifier.height(14.dp))
                LazyRow(
                    contentPadding = PaddingValues(horizontal = 16.dp),
                    horizontalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    items(state.categories.take(6)) { cat ->
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier.clickable { onCategoryClick(cat.slug) }
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(72.dp)
                                    .clip(CircleShape)
                                    .background(CreamSurface)
                                    .border(1.dp, Color(0xFFD4C3A3), CircleShape)
                                    .padding(4.dp)
                            ) {
                                AsyncImage(
                                    model = resolveImg(cat.imageUrl),
                                    contentDescription = cat.name,
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier
                                        .fillMaxSize()
                                        .clip(CircleShape)
                                )
                            }
                            Spacer(Modifier.height(6.dp))
                            Text(
                                text = cat.name,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium,
                                color = InkText
                            )
                        }
                    }
                }
            }
        }

        // Split Editorial Cards
        item {
            Column(
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                EditorialBannerCard(
                    title = "THE BRIDAL COLLECTION —",
                    subtitle = "Handcrafted in 1-gram gold-plated brass & faux Kundan.",
                    cta = "Discover Bridal →",
                    imgUrl = resolveImg("/images/banner-bridal.jpg"),
                    onClick = onExploreClick
                )
                EditorialBannerCard(
                    title = "EVERYDAY LUXURY —",
                    subtitle = "Modern heritage designs crafted for daily elegance.",
                    cta = "Explore Casuals →",
                    imgUrl = resolveImg("/images/banner-everyday.jpg"),
                    onClick = onExploreClick
                )
            }
        }

        // Featured Collection Header
        item {
            Text(
                text = "✦ Featured Collection ✦",
                fontFamily = FontFamily.Serif,
                fontSize = 22.sp,
                fontWeight = FontWeight.Medium,
                color = InkText,
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 4.dp)
            )
            Spacer(Modifier.height(10.dp))
        }

        // Featured 2-column grid
        val rows = state.featuredProducts.chunked(2)
        items(rows) { rowItems ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 6.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                rowItems.forEach { product ->
                    ProductGridCard(
                        product = product,
                        imageUrl = resolveImg(product.primaryImage),
                        isSaved = wishlistIds.contains(product.id),
                        onClick = { onProductClick(product.slug) },
                        onToggleWishlist = { onToggleWishlist(product.id) },
                        modifier = Modifier.weight(1f)
                    )
                }
                if (rowItems.size == 1) {
                    Spacer(Modifier.weight(1f))
                }
            }
        }
    }
}

@Composable
private fun EditorialBannerCard(
    title: String,
    subtitle: String,
    cta: String,
    imgUrl: String,
    onClick: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(12.dp),
        color = CreamSurface,
        border = BorderStroke(1.dp, BorderSand),
        modifier = Modifier
            .fillMaxWidth()
            .height(126.dp)
            .clickable { onClick() }
    ) {
        Row(modifier = Modifier.fillMaxSize()) {
            Column(
                modifier = Modifier
                    .weight(1.15f)
                    .padding(14.dp),
                verticalArrangement = Arrangement.SpaceBetween
            ) {
                Column {
                    Text(
                        text = title,
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = InkText
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = subtitle,
                        fontSize = 11.5.sp,
                        lineHeight = 16.sp,
                        color = MutedText
                    )
                }
                Text(
                    text = cta,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = GoldDeep
                )
            }
            AsyncImage(
                model = imgUrl,
                contentDescription = title,
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .weight(0.85f)
                    .fillMaxHeight()
            )
        }
    }
}

@Composable
fun ProductGridCard(
    product: ProductSummaryDto,
    imageUrl: String,
    isSaved: Boolean,
    onClick: () -> Unit,
    onToggleWishlist: () -> Unit,
    modifier: Modifier = Modifier
) {
    val gallery = product.variants.firstOrNull()?.mediaUrls?.ifEmpty { listOf(product.primaryImage) }
        ?: listOf(product.primaryImage)
    val pagerState = rememberPagerState(pageCount = { gallery.size })

    LaunchedEffect(gallery.size) {
        if (gallery.size > 1) {
            while (true) {
                delay(3000L)
                if (!pagerState.isScrollInProgress) {
                    pagerState.animateScrollToPage((pagerState.currentPage + 1) % gallery.size)
                }
            }
        }
    }

    Column(
        modifier = modifier.clickable { onClick() }
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(1f)
                .clip(RoundedCornerShape(12.dp))
                .background(CreamSurface)
                .border(1.dp, BorderSand, RoundedCornerShape(12.dp))
        ) {
            if (gallery.size > 1) {
                HorizontalPager(
                    state = pagerState,
                    modifier = Modifier.fillMaxSize()
                ) { page ->
                    val slideUrl = if (gallery[page].startsWith("http")) {
                        gallery[page]
                    } else {
                        val base = imageUrl.substringBefore("/images/")
                        if (base != imageUrl) "$base${gallery[page]}" else imageUrl
                    }
                    AsyncImage(
                        model = slideUrl,
                        contentDescription = product.name,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize()
                    )
                }
            } else {
                AsyncImage(
                    model = imageUrl,
                    contentDescription = product.name,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
            }
            Box(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(8.dp)
                    .size(30.dp)
                    .clip(CircleShape)
                    .background(Color.White.copy(alpha = 0.88f))
                    .border(1.dp, BorderSand, CircleShape)
                    .clickable { onToggleWishlist() },
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = if (isSaved) Icons.Filled.Favorite else Icons.Outlined.FavoriteBorder,
                    contentDescription = "Wishlist",
                    tint = if (isSaved) GoldDeep else MutedText,
                    modifier = Modifier.size(16.dp)
                )
            }
        }
        Spacer(Modifier.height(8.dp))
        Text(
            text = product.name,
            fontSize = 13.sp,
            fontWeight = FontWeight.Medium,
            color = InkText,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        Text(
            text = formatInr(product.displayPrice),
            fontSize = 14.sp,
            fontWeight = FontWeight.Bold,
            color = InkText
        )
    }
}
